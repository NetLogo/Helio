import type { PackageVersion } from '#prisma/index';
import workersConfig from '#src/config/workers.ts';
import { generateObjectKey } from '#src/modules/file/domain/object-key.ts';
import {
  describeNameOwnership,
  generateBundleDownloadName,
  LOCKFILE_DOWNLOAD_NAME,
  normalizePackageVersion,
  splitContributors,
} from '#src/modules/package/domain/package.domain.ts';
import {
  PackageNotFoundError,
  PackageVersionNotPublishedError,
  PackageVersionTakenError,
} from '#src/modules/package/domain/package.errors.ts';
import type {
  Availability,
  PackageDetail,
  PackageListItem,
  PackageSpec,
  PackageVersionDetail,
  PublishedObjects,
  PublishingHistory,
  PublishInput,
  PublishVersionJob,
  Resolution,
} from '#src/modules/package/domain/package.types.ts';
import type { ListPackagesFilters } from '#src/modules/package/queries/list-packages.query.ts';
import type { Paginated } from '#src/shared/db/repository.port.ts';
import type { TransactionContext } from '#src/shared/db/transaction.port.ts';
import { ArgumentInvalidException, UnexpectedBehaviorException } from '#src/shared/exceptions/index.ts';

function readPublishedAt(row: PackageVersion): Date {
  if (row.publishedAt === null) {
    throw new UnexpectedBehaviorException(`Published version ${row.id} has no publishedAt`);
  }
  return row.publishedAt;
}

export default function makePackageService({
  transactionManager,
  jobQueue,
  fileService,
  packageRepository,
  listPackagesQuery,
}: Dependencies) {
  function toVersionDetail(name: string, row: PackageVersion): PackageVersionDetail {
    return {
      name,
      version: row.version,
      displayName: row.displayName,
      shortDescription: row.shortDescription,
      longDescription: row.longDescription,
      homepage: row.homepage,
      license: row.license,
      contributors: splitContributors(row.contributors),
      publishedAt: readPublishedAt(row),
      bundleUrl: fileService.getPublicUrl(generateObjectKey(row.bundleHash)),
      lockfileUrl: fileService.getPublicUrl(generateObjectKey(row.lockfileHash)),
    };
  }

  function toResolution(
    spec: PackageSpec,
    published: Array<PublishedObjects> | undefined,
  ): Resolution {
    const request = { name: spec.name, version: spec.version ?? null };
    if (!published) return { ...request, status: 'unknown' };
    const wanted = spec.version === undefined ? undefined : normalizePackageVersion(spec.version);
    const match =
      spec.version === undefined
        ? published[0]
        : published.find(({ version }) => version === wanted);
    if (!match) return { ...request, status: 'unpublished' };
    return {
      ...request,
      status: 'published',
      resolved: {
        version: match.version,
        bundleUrl: fileService.getPublicUrl(generateObjectKey(match.bundleHash)),
        lockfileUrl: fileService.getPublicUrl(generateObjectKey(match.lockfileHash)),
      },
    };
  }

  return {
    async list(query: ListPackagesFilters): Promise<Paginated<PackageListItem>> {
      return listPackagesQuery.execute(query);
    },

    async findByName(name: string): Promise<PackageDetail> {
      const pkg = await transactionManager.run(async (ctx) =>
        packageRepository.findPublishedPackage(ctx, name),
      );
      const [latest] = pkg?.versions ?? [];
      if (!pkg || !latest) throw new PackageNotFoundError(name);
      return {
        name: pkg.name,
        author: pkg.author,
        latest: toVersionDetail(pkg.name, latest),
        versions: pkg.versions.map((row) => ({
          version: row.version,
          publishedAt: readPublishedAt(row),
        })),
      };
    },

    async findVersion(name: string, version: string): Promise<PackageVersionDetail> {
      const canonical = normalizePackageVersion(version);
      const row =
        canonical === undefined
          ? null
          : await transactionManager.run(async (ctx) =>
              packageRepository.findPublishedVersion(ctx, name, canonical),
            );
      if (!row) throw new PackageNotFoundError(name, version);
      return toVersionDetail(name, row);
    },

    async checkPublishable(
      viewerId: string,
      name: string,
      version?: string,
    ): Promise<Availability> {
      const canonical = version === undefined ? undefined : normalizePackageVersion(version);
      if (version !== undefined && canonical === undefined) {
        throw new ArgumentInvalidException(`Version ${version} is not MAJOR.MINOR[.PATCH]`);
      }
      const history = await transactionManager.run(async (ctx) =>
        packageRepository.findPublishingHistory(ctx, {
          name,
          authorId: viewerId,
          version: canonical,
        }),
      );
      return {
        name: describeNameOwnership(history.nameOwnerId, viewerId),
        ...(version !== undefined && { version: history.versionTaken ? 'taken' : 'free' }),
      };
    },

    async resolve(specs: Array<PackageSpec>): Promise<Array<Resolution>> {
      const names = [...new Set(specs.map(({ name }) => name))];
      const publishedByName = await transactionManager.run(async (ctx) =>
        packageRepository.findPublishedObjectsByName(ctx, names),
      );
      return specs.map((spec) => toResolution(spec, publishedByName.get(spec.name)));
    },

    async findPublishingHistory(
      ctx: TransactionContext,
      query: { name: string; authorId: string; version: string },
    ): Promise<PublishingHistory> {
      return packageRepository.findPublishingHistory(ctx, query);
    },

    async publish(
      ctx: TransactionContext,
      { name, authorId, ...version }: PublishInput,
    ): Promise<void> {
      const pkg = await packageRepository.ensurePackage(ctx, name, authorId);
      const versionId = await packageRepository.insertVersion(ctx, pkg.id, version);
      if (!versionId) throw new PackageVersionTakenError(name, version.version);
      const job: PublishVersionJob = { versionId };
      await jobQueue.sendTx(ctx, workersConfig.publishVersion.queueName, job, {
        singletonKey: versionId,
      });
    },

    // The publish-version job body, also the reconciler's repair for a published version whose public object is missing.
    // Idempotent: copies land on the same keys and the flip is guarded on pending. No storage call runs inside a transaction.
    async publishVersion(versionId: string): Promise<void> {
      const row = await transactionManager.run(async (ctx) =>
        packageRepository.findVersionToPublish(ctx, versionId),
      );
      if (!row) return;
      await fileService.copyToPublic(generateObjectKey(row.bundleHash), {
        contentType: 'application/zip',
        downloadName: generateBundleDownloadName(row.package.name, row.version),
      });
      await fileService.copyToPublic(generateObjectKey(row.lockfileHash), {
        contentType: 'application/json',
        downloadName: LOCKFILE_DOWNLOAD_NAME,
      });
      await transactionManager.run(async (ctx) => packageRepository.markPublished(ctx, versionId));
    },

    // The row stays so the version is never reused. The public copy goes after commit, and the reconciler removes it
    // if a crash lands between the two. Private objects stay while the row references them.
    async unpublish(name: string, version: string): Promise<void> {
      const canonical = normalizePackageVersion(version);
      if (canonical === undefined) throw new PackageNotFoundError(name, version);
      const freed = await transactionManager.run(async (ctx) => {
        const versionId = await packageRepository.findVersionId(ctx, name, canonical);
        if (!versionId) throw new PackageNotFoundError(name, version);
        const hashes = await packageRepository.unpublish(ctx, versionId);
        if (!hashes) throw new PackageVersionNotPublishedError(name, version);
        const candidates = [hashes.bundleHash, hashes.lockfileHash];
        const shared = await Promise.all(
          candidates.map(async (hash) => packageRepository.isHashPublishedOrPending(ctx, hash)),
        );
        return candidates.filter((_, index) => !shared[index]);
      });
      for (const hash of freed) await fileService.deletePublic(generateObjectKey(hash));
    },
  };
}
