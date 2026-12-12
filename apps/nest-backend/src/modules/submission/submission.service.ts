import type { SubmissionStatus } from '#prisma/index';
import workersConfig from '#src/config/workers.ts';
import { generateObjectKey } from '#src/modules/file/domain/object-key.ts';
import {
  generateBundleDownloadName,
  LOCKFILE_DOWNLOAD_NAME,
} from '#src/modules/package/domain/package.domain.ts';
import type {
  PackageContextRecord,
  SubmissionRecord,
} from '#src/modules/submission/database/submission.repository.ts';
import {
  newSubmission,
  toPublishInput,
} from '#src/modules/submission/domain/submission-factory.ts';
import {
  checkAuthorNotBanned,
  checkNameNotReserved,
  checkNameOwnership,
  checkOpenLimits,
  checkVersionFree,
} from '#src/modules/submission/domain/submission-policy.ts';
import { canTransition } from '#src/modules/submission/domain/submission-state.ts';
import {
  SubmissionConflictError,
  SubmissionNotFoundError,
} from '#src/modules/submission/domain/submission.errors.ts';
import type {
  BundleUpload,
  ExistingPackage,
  NewSubmissionInput,
  ProcessSubmissionJob,
  SubmissionDetail,
  SubmissionEntity,
  SubmissionFilters,
  SubmissionListItem,
  Viewer,
} from '#src/modules/submission/domain/submission.types.ts';
import type { Paginated, PaginatedQueryParams } from '#src/shared/db/repository.port.ts';
import type { TransactionContext } from '#src/shared/db/transaction.port.ts';
import { UnexpectedBehaviorException } from '#src/shared/exceptions/index.ts';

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
  function toExistingPackage({ name, author, versions }: PackageContextRecord): ExistingPackage {
    const [latest] = versions;
    if (!latest) return { author, latest: null };
    if (latest.publishedAt === null) {
      throw new UnexpectedBehaviorException(
        `Published version ${name}@${latest.version} has no publishedAt`,
      );
    }
    return {
      author,
      latest: {
        version: latest.version,
        publishedAt: latest.publishedAt,
        bundleUrl: fileService.getPublicUrl(generateObjectKey(latest.bundleHash)),
      },
    };
  }

  async function withExistingPackages(
    ctx: TransactionContext,
    records: Array<SubmissionRecord>,
  ): Promise<Array<SubmissionListItem>> {
    const contexts = await submissionRepository.findPackageContexts(ctx, [
      ...new Set(records.map(({ name }) => name)),
    ]);
    return records.map((record) => {
      const context = contexts.get(record.name);
      return {
        ...submissionMapper.toEntity(record),
        existingPackage: context ? toExistingPackage(context) : null,
      };
    });
  }

  return {
    // Upload first: the object is immutable and content addressed, so a refused create leaves an orphan the reconciler removes.
    // The policy checks read and count inside the insert's transaction. Read committed lets two concurrent creates both
    // pass; accepted.
    async create(
      authorId: string,
      input: NewSubmissionInput,
      bundle: BundleUpload,
    ): Promise<SubmissionEntity> {
      const { hash } = await fileService.upload(bundle);

      const record = await transactionManager.run(async (ctx) => {
        const history = await packageService.findPublishingHistory(ctx, {
          name: input.name,
          authorId,
          version: input.version,
        });
        const [author, byAuthor, byName] = await Promise.all([
          submissionRepository.findAuthor(ctx, authorId),
          submissionRepository.countOpen(ctx, { authorId }),
          submissionRepository.countOpen(ctx, { name: input.name }),
        ]);
        const submission = { name: input.name, version: input.version, authorId };
        for (const result of [
          checkAuthorNotBanned(author),
          checkNameNotReserved(submission),
          checkNameOwnership(history, submission),
          checkVersionFree(history, submission),
          checkOpenLimits(history, submission, { byAuthor, byName }),
        ]) {
          if (!result.ok) throw result.error;
        }

        const inserted = await submissionRepository.insert(
          ctx,
          newSubmission(authorId, input, hash),
        );
        const job: ProcessSubmissionJob = { submissionId: inserted.id };
        await jobQueue.sendTx(ctx, workersConfig.processSubmission.queueName, job, {
          singletonKey: inserted.id,
        });
        await submissionMailService.received(inserted, ctx);
        return inserted;
      });
      return submissionMapper.toEntity(record);
    },

    async list(
      viewer: Viewer,
      filters: SubmissionFilters,
      params: PaginatedQueryParams,
    ): Promise<Paginated<SubmissionListItem>> {
      return transactionManager.run(async (ctx) => {
        const page = await submissionRepository.list(ctx, viewer, filters, params);
        return { ...page, data: await withExistingPackages(ctx, page.data) };
      });
    },

    async findById(viewer: Viewer, id: string): Promise<SubmissionDetail> {
      const item = await transactionManager.run(async (ctx) => {
        const record = await submissionRepository.findById(ctx, viewer, id);
        if (!record) return undefined;
        const [withPackage] = await withExistingPackages(ctx, [record]);
        return withPackage;
      });
      if (!item) throw new SubmissionNotFoundError(id);
      const [bundleUrl, lockfileUrl] = await Promise.all([
        fileService.getUrl(generateObjectKey(item.bundleHash), {
          downloadName: generateBundleDownloadName(item.name, item.version),
        }),
        item.lockfileHash
          ? fileService.getUrl(generateObjectKey(item.lockfileHash), {
              downloadName: LOCKFILE_DOWNLOAD_NAME,
            })
          : null,
      ]);
      return { ...item, bundleUrl, lockfileUrl };
    },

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

    async cancel(id: string, actorId: string): Promise<SubmissionEntity> {
      const record = await transactionManager.run(async (ctx) => {
        checkCanMove(await submissionRepository.findByIdOrThrow(ctx, id), 'canceled');
        return submissionRepository.cancel(ctx, id, actorId);
      });
      return submissionMapper.toEntity(record);
    },
  };
}
