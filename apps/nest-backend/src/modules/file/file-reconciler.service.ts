import workersConfig from '#src/config/workers.ts';
import { generateObjectKey } from '#src/modules/file/domain/object-key.ts';
import type { StoredObject } from '#src/modules/file/file.service.ts';
import type { VersionObjects } from '#src/modules/package/database/package.repository.ts';
import type { PublishVersionJob } from '#src/modules/package/domain/package.types.ts';
import { subtractMs } from '#src/shared/utils/dates.ts';

export type ReconcileCounts = { requeued: number; purgedPublic: number; purgedPrivate: number };

const config = workersConfig.fileReconciler;

function collectHashes(versions: Array<VersionObjects>): Array<string> {
  return versions.flatMap((version) => [version.bundleHash, version.lockfileHash]);
}

function selectOrphans(
  objects: Array<StoredObject>,
  referenced: Set<string>,
  graceBefore: Date,
): Array<StoredObject> {
  return objects.filter(
    (object) => !referenced.has(object.hash) && object.lastModified < graceBefore,
  );
}

export default function makeFileReconcilerService({
  transactionManager,
  jobQueue,
  fileService,
  packageRepository,
  submissionRepository,
}: Dependencies) {
  async function requeue(versionId: string): Promise<void> {
    const job: PublishVersionJob = { versionId };
    await transactionManager.run(async (ctx) =>
      jobQueue.sendTx(ctx, workersConfig.publishVersion.queueName, job, {
        singletonKey: versionId,
      }),
    );
  }

  async function isPublicCopyMissing(version: VersionObjects): Promise<boolean> {
    for (const hash of [version.bundleHash, version.lockfileHash]) {
      if (!(await fileService.existsPublic(generateObjectKey(hash)))) return true;
    }
    return false;
  }

  async function needsPublish(version: VersionObjects, graceBefore: Date): Promise<boolean> {
    if (version.status === 'pending') return version.createdAt < graceBefore;
    if (version.status === 'published') return isPublicCopyMissing(version);
    return false;
  }

  async function requeuePublishes(
    versions: Array<VersionObjects>,
    graceBefore: Date,
  ): Promise<number> {
    let requeued = 0;
    for (const version of versions) {
      if (!(await needsPublish(version, graceBefore))) continue;
      await requeue(version.id);
      requeued += 1;
    }
    return requeued;
  }

  // Grace applies here too: a version committed after the read has its public copy made before its row is visible.
  async function purgePublic(versions: Array<VersionObjects>, graceBefore: Date): Promise<number> {
    const live = new Set(
      collectHashes(versions.filter((version) => version.status !== 'unpublished')),
    );
    const orphans = selectOrphans(await fileService.listPublic(), live, graceBefore);
    for (const orphan of orphans) await fileService.deletePublic(generateObjectKey(orphan.hash));
    return orphans.length;
  }

  // A create with the same bytes re-puts the object between the list and the delete, so its age is read again first.
  async function deletePrivateIfStale(key: string, graceBefore: Date): Promise<boolean> {
    const head = await fileService.headPrivate(key);
    if (!head || head.lastModified >= graceBefore) return false;
    await fileService.delete(key);
    return true;
  }

  async function purgePrivate(
    versions: Array<VersionObjects>,
    submissionHashes: Set<string>,
    graceBefore: Date,
  ): Promise<number> {
    const referenced = new Set([...collectHashes(versions), ...submissionHashes]);
    const orphans = selectOrphans(await fileService.listPrivate(), referenced, graceBefore);
    let purged = 0;
    for (const orphan of orphans) {
      if (await deletePrivateIfStale(generateObjectKey(orphan.hash), graceBefore)) purged += 1;
    }
    return purged;
  }

  return {
    async reconcile(now: Date): Promise<ReconcileCounts> {
      const graceBefore = subtractMs(now, config.graceMs);
      const { versions, submissionHashes } = await transactionManager.run(async (ctx) => ({
        versions: await packageRepository.listReferencedHashes(ctx),
        submissionHashes: await submissionRepository.listReferencedHashes(ctx),
      }));
      const requeued = await requeuePublishes(versions, graceBefore);
      const purgedPublic = await purgePublic(versions, graceBefore);
      const purgedPrivate = await purgePrivate(versions, submissionHashes, graceBefore);
      return { requeued, purgedPublic, purgedPrivate };
    },
  };
}
