import type { PackageVersion } from '#prisma/index';
import { PackageNameTakenError } from '#src/modules/package/domain/package.errors.ts';
import type { PackageAuthor, PublishingHistory, PublishInput } from '#src/modules/package/domain/package.types.ts';
import { resolveTransaction } from '#src/shared/db/prisma-transaction.manager.ts';
import type { TransactionContext } from '#src/shared/db/transaction.port.ts';
import { newId } from '#src/shared/utils/id.ts';

export type VersionToPublish = PackageVersion & { package: { name: string } };

export type VersionObjects = Pick<PackageVersion, 'id' | 'status' | 'bundleHash' | 'lockfileHash' | 'createdAt'>;

export type PublishedPackage = {
  name: string;
  author: PackageAuthor;
  // newest first
  versions: Array<PackageVersion>;
};

export default function makePackageRepository() {
  return {
    // An object, not positional: name and authorId are both strings.
    async findPublishingHistory(
      ctx: TransactionContext,
      query: { name: string; authorId: string; version?: string },
    ): Promise<PublishingHistory> {
      const tx = resolveTransaction(ctx);
      const { name, authorId, version } = query;
      const [owner, nameVersions, authorVersions, versionRows] = await Promise.all([
        tx.package.findUnique({ where: { name }, select: { authorId: true } }),
        tx.packageVersion.count({ where: { status: 'published', package: { name } } }),
        tx.packageVersion.count({ where: { status: 'published', package: { authorId } } }),
        version === undefined ? 0 : tx.packageVersion.count({ where: { version, package: { name } } }),
      ]);
      return {
        nameOwnerId: owner?.authorId ?? null,
        nameHasPublished: nameVersions > 0,
        authorHasPublished: authorVersions > 0,
        versionTaken: versionRows > 0,
      };
    },

    // INSERT ... ON CONFLICT (name) DO NOTHING, then read: two first approvals by one author both get the row, a rival gets 409.
    async ensurePackage(ctx: TransactionContext, name: string, authorId: string): Promise<{ id: string }> {
      const tx = resolveTransaction(ctx);
      await tx.package.createMany({ data: [{ name, authorId }], skipDuplicates: true });
      const pkg = await tx.package.findUniqueOrThrow({ where: { name }, select: { id: true, authorId: true } });
      if (pkg.authorId !== authorId) throw new PackageNameTakenError(name);
      return { id: pkg.id };
    },

    // Create's checkVersionFree refuses most repeats; this catches the ones approved after their create.
    // ON CONFLICT DO NOTHING instead of catching P2002: the only conflict that can happen is (packageId, version), because
    // submissionId is approved once, so null means that version exists and no Prisma error metadata is parsed.
    async insertVersion(
      ctx: TransactionContext,
      packageId: string,
      input: Omit<PublishInput, 'name' | 'authorId'>,
    ): Promise<string | null> {
      const id = newId();
      const { count } = await resolveTransaction(ctx).packageVersion.createMany({
        data: [{ ...input, id, packageId }],
        skipDuplicates: true,
      });
      return count === 0 ? null : id;
    },

    // null for a version unpublished by a moderator: it must never come back by itself
    async findVersionToPublish(ctx: TransactionContext, versionId: string): Promise<VersionToPublish | null> {
      const row = await resolveTransaction(ctx).packageVersion.findUniqueOrThrow({
        where: { id: versionId },
        include: { package: { select: { name: true } } },
      });
      return row.status === 'unpublished' ? null : row;
    },

    async markPublished(ctx: TransactionContext, versionId: string): Promise<void> {
      await resolveTransaction(ctx).packageVersion.updateMany({
        where: { id: versionId, status: 'pending' },
        data: { status: 'published', publishedAt: new Date() },
      });
    },

    // null when the version was not published (pending, already unpublished)
    async unpublish(
      ctx: TransactionContext,
      versionId: string,
    ): Promise<{ bundleHash: string; lockfileHash: string } | null> {
      const tx = resolveTransaction(ctx);
      const { count } = await tx.packageVersion.updateMany({
        where: { id: versionId, status: 'published' },
        data: { status: 'unpublished' },
      });
      if (count === 0) return null;
      return tx.packageVersion.findUniqueOrThrow({
        where: { id: versionId },
        select: { bundleHash: true, lockfileHash: true },
      });
    },

    async isHashPublished(ctx: TransactionContext, hash: string): Promise<boolean> {
      const count = await resolveTransaction(ctx).packageVersion.count({
        where: { status: 'published', OR: [{ bundleHash: hash }, { lockfileHash: hash }] },
      });
      return count > 0;
    },

    // For the file reconciler: every version with the columns its rules read
    async listReferencedHashes(ctx: TransactionContext): Promise<Array<VersionObjects>> {
      return resolveTransaction(ctx).packageVersion.findMany({
        select: { id: true, status: true, bundleHash: true, lockfileHash: true, createdAt: true },
      });
    },

    // Any status: unpublish resolves the id first and reports a version that is not published on its own
    async findVersionId(ctx: TransactionContext, name: string, version: string): Promise<string | null> {
      const row = await resolveTransaction(ctx).packageVersion.findFirst({
        where: { version, package: { name } },
        select: { id: true },
      });
      return row?.id ?? null;
    },

    // null when the name has no published version, so a package with only pending or unpublished versions is not found
    async findPublishedPackage(ctx: TransactionContext, name: string): Promise<PublishedPackage | null> {
      const pkg = await resolveTransaction(ctx).package.findUnique({
        where: { name },
        select: {
          name: true,
          author: { select: { id: true, name: true } },
          versions: { where: { status: 'published' }, orderBy: { publishedAt: 'desc' } },
        },
      });
      return pkg && pkg.versions.length > 0 ? pkg : null;
    },

    async findPublishedVersion(ctx: TransactionContext, name: string, version: string): Promise<PackageVersion | null> {
      return resolveTransaction(ctx).packageVersion.findFirst({
        where: { version, status: 'published', package: { name } },
      });
    },
  };
}
