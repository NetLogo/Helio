import type { SubmissionStatus } from '#prisma/index';
import workersConfig from '#src/config/workers.ts';
import { generateObjectKey } from '#src/modules/file/domain/object-key.ts';
import { generateBundleDownloadName, LOCKFILE_DOWNLOAD_NAME } from '#src/modules/package/domain/package.domain.ts';
import type { SubmissionRecord } from '#src/modules/submission/database/submission.repository.ts';
import { newSubmission, toPublishInput } from '#src/modules/submission/domain/submission-factory.ts';
import {
  checkAuthorNotBanned,
  checkNameOwnership,
  checkOpenLimits,
  checkVersionFree,
} from '#src/modules/submission/domain/submission-policy.ts';
import { canTransition } from '#src/modules/submission/domain/submission-state.ts';
import { SubmissionConflictError, SubmissionNotFoundError } from '#src/modules/submission/domain/submission.errors.ts';
import type {
  BundleUpload,
  NewSubmissionInput,
  ProcessSubmissionJob,
  SubmissionDetail,
  SubmissionEntity,
  SubmissionFilters,
  Viewer,
} from '#src/modules/submission/domain/submission.types.ts';
import type { Paginated, PaginatedQueryParams } from '#src/shared/db/repository.port.ts';

// The repository's guarded update is still the real check; this refuses early, before the ban read or any write.
function checkCanMove(current: SubmissionRecord, to: SubmissionStatus): void {
  if (!canTransition(current.status, to)) throw new SubmissionConflictError(current.id, to);
}

export default function makeSubmissionService({
  transactionManager,
  jobQueue,
  fileService,
  packageService,
  submissionRepository,
  submissionMailService,
  submissionMapper,
}: Dependencies) {
  return {
    // Upload first: the object is immutable and content addressed, so a refused create leaves an orphan the reconciler removes.
    // The policy checks read and count inside the insert's transaction. Read committed lets two concurrent creates both
    // pass; accepted.
    async create(authorId: string, input: NewSubmissionInput, bundle: BundleUpload): Promise<SubmissionEntity> {
      const { hash } = await fileService.upload(bundle);

      const record = await transactionManager.run(async (ctx) => {
        const history = await packageService.findPublishingHistory(ctx, {
          name: input.name,
          authorId,
          version: input.version,
        });
        const [byAuthor, byName] = await Promise.all([
          submissionRepository.countOpen(ctx, { authorId }),
          submissionRepository.countOpen(ctx, { name: input.name }),
        ]);
        const submission = { name: input.name, version: input.version, authorId };
        for (const result of [
          checkNameOwnership(history, submission),
          checkVersionFree(history, submission),
          checkOpenLimits(history, submission, { byAuthor, byName }),
        ]) {
          if (!result.ok) throw result.error;
        }

        const inserted = await submissionRepository.insert(ctx, newSubmission(authorId, input, hash));
        const job: ProcessSubmissionJob = { submissionId: inserted.id };
        await jobQueue.sendTx(ctx, workersConfig.processSubmission.queueName, job, { singletonKey: inserted.id });
        await submissionMailService.received(inserted, ctx);
        return inserted;
      });
      return submissionMapper.toEntity(record);
    },

    async list(
      viewer: Viewer,
      filters: SubmissionFilters,
      params: PaginatedQueryParams,
    ): Promise<Paginated<SubmissionEntity>> {
      const page = await transactionManager.run(async (ctx) => submissionRepository.list(ctx, viewer, filters, params));
      return { ...page, data: page.data.map((record) => submissionMapper.toEntity(record)) };
    },

    // Presigned on the private bucket: a submission's objects are public only once a version of it is published.
    async findById(viewer: Viewer, id: string): Promise<SubmissionDetail> {
      const record = await transactionManager.run(async (ctx) => submissionRepository.findById(ctx, viewer, id));
      if (!record) throw new SubmissionNotFoundError(id);
      const [bundleUrl, lockfileUrl] = await Promise.all([
        fileService.getUrl(generateObjectKey(record.bundleHash), {
          downloadName: generateBundleDownloadName(record.name, record.version),
        }),
        record.lockfileHash
          ? fileService.getUrl(generateObjectKey(record.lockfileHash), { downloadName: LOCKFILE_DOWNLOAD_NAME })
          : null,
      ]);
      return { ...submissionMapper.toEntity(record), bundleUrl, lockfileUrl };
    },

    // The ban policy reads the record first; after it each step takes the previous step's result, so the order is the data
    // flow. All share one transaction: a second moderator, a taken version or a rival name owner rolls back everything.
    async approve(id: string, moderatorId: string, note?: string): Promise<SubmissionEntity> {
      const record = await transactionManager.run(async (ctx) => {
        const current = await submissionRepository.findByIdOrThrow(ctx, id);
        checkCanMove(current, 'approved');
        const allowed = checkAuthorNotBanned(current.author);
        if (!allowed.ok) throw allowed.error;
        const approved = await submissionRepository.transition(ctx, id, 'approved', {
          decidedById: moderatorId,
          decidedAt: new Date(),
          note: note ?? null,
        });
        await packageService.publish(ctx, toPublishInput(approved));
        await submissionMailService.notify(approved, ctx);
        return approved;
      });
      return submissionMapper.toEntity(record);
    },

    async reject(id: string, moderatorId: string, note: string): Promise<SubmissionEntity> {
      const record = await transactionManager.run(async (ctx) => {
        checkCanMove(await submissionRepository.findByIdOrThrow(ctx, id), 'rejected');
        const rejected = await submissionRepository.transition(ctx, id, 'rejected', {
          decidedById: moderatorId,
          decidedAt: new Date(),
          note,
        });
        await submissionMailService.notify(rejected, ctx);
        return rejected;
      });
      return submissionMapper.toEntity(record);
    },

    // Author only, enforced in the repository's WHERE; from pending, processing or in_review. A worker mid flight finds
    // its next transition conflicting and stops. Also how a newcomer frees their one open submission: cancel, then create.
    async cancel(id: string, actorId: string): Promise<SubmissionEntity> {
      const record = await transactionManager.run(async (ctx) => {
        checkCanMove(await submissionRepository.findByIdOrThrow(ctx, id), 'canceled');
        return submissionRepository.cancel(ctx, id, actorId);
      });
      return submissionMapper.toEntity(record);
    },
  };
}
