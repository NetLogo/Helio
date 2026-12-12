import type { Prisma, Submission, SubmissionStatus, User } from '#prisma/index';
import type {
  SubmissionFilters,
  TransitionData,
  Viewer,
} from '#src/modules/submission/domain/submission.types.ts';
import { submissionTransitions } from '#src/modules/submission/domain/submission-state.ts';
import { SubmissionConflictError } from '#src/modules/submission/domain/submission.errors.ts';
import { resolveTransaction } from '#src/shared/db/prisma-transaction.manager.ts';
import {
  paginate,
  type Paginated,
  type PaginatedQueryParams,
} from '#src/shared/db/repository.port.ts';
import type { TransactionContext } from '#src/shared/db/transaction.port.ts';

export type SubmissionRecord = Submission & { author: Pick<User, 'id' | 'name' | 'banned'> };

export type PackageContextRecord = {
  name: string;
  author: Pick<User, 'id' | 'name'>;
  versions: Array<{ version: string; publishedAt: Date | null; bundleHash: string }>;
};

const include = { author: { select: { id: true, name: true, banned: true } } } as const;

function buildScopeWhere(viewer: Viewer): Prisma.SubmissionWhereInput {
  if (viewer.systemRole === 'admin' || viewer.systemRole === 'moderator') return {};
  return { authorId: viewer.id };
}

export default function makeSubmissionRepository() {
  // The one way a status changes. The WHERE carries the allowed sources from the state machine, so a late job, a second
  // moderator or a cancel after approval all get count 0 and a conflict, never a silent overwrite.
  async function move(
    ctx: TransactionContext,
    submissionId: string,
    to: SubmissionStatus,
    data: TransitionData,
    guard: Prisma.SubmissionWhereInput,
  ): Promise<SubmissionRecord> {
    const tx = resolveTransaction(ctx);
    const { count } = await tx.submission.updateMany({
      where: { ...guard, id: submissionId, status: { in: [...submissionTransitions[to]] } },
      data: { ...data, status: to },
    });
    if (count === 0) throw new SubmissionConflictError(submissionId, to);
    return tx.submission.findUniqueOrThrow({ where: { id: submissionId }, include });
  }

  return {
    async transition(
      ctx: TransactionContext,
      submissionId: string,
      to: SubmissionStatus,
      data: TransitionData = {},
    ): Promise<SubmissionRecord> {
      return move(ctx, submissionId, to, data, {});
    },

    async findByIdOrThrow(
      ctx: TransactionContext,
      submissionId: string,
    ): Promise<SubmissionRecord> {
      return resolveTransaction(ctx).submission.findUniqueOrThrow({
        where: { id: submissionId },
        include,
      });
    },

    async findById(
      ctx: TransactionContext,
      viewer: Viewer,
      submissionId: string,
    ): Promise<SubmissionRecord | null> {
      return resolveTransaction(ctx).submission.findFirst({
        where: { AND: [buildScopeWhere(viewer), { id: submissionId }] },
        include,
      });
    },

    async cancelOpenByAuthor(ctx: TransactionContext, authorId: string): Promise<void> {
      await resolveTransaction(ctx).submission.updateMany({
        where: { authorId, status: { in: [...submissionTransitions.canceled] } },
        data: { status: 'canceled' },
      });
    },

    async cancel(
      ctx: TransactionContext,
      submissionId: string,
      authorId: string,
    ): Promise<SubmissionRecord> {
      return move(ctx, submissionId, 'canceled', {}, { authorId });
    },

    async findAuthor(
      ctx: TransactionContext,
      authorId: string,
    ): Promise<SubmissionRecord['author']> {
      return resolveTransaction(ctx).user.findUniqueOrThrow({
        where: { id: authorId },
        select: include.author.select,
      });
    },

    async insert(
      ctx: TransactionContext,
      data: Prisma.SubmissionUncheckedCreateInput,
    ): Promise<SubmissionRecord> {
      return resolveTransaction(ctx).submission.create({ data, include });
    },

    async countOpen(
      ctx: TransactionContext,
      by: { authorId: string } | { name: string },
    ): Promise<number> {
      return resolveTransaction(ctx).submission.count({
        where: { ...by, status: { in: ['pending', 'processing', 'in_review'] } },
      });
    },

    // AND, not a spread: a user supplied authorId filter can narrow the scope but never replace it
    async list(
      ctx: TransactionContext,
      viewer: Viewer,
      filters: SubmissionFilters,
      params: PaginatedQueryParams,
    ): Promise<Paginated<SubmissionRecord>> {
      const tx = resolveTransaction(ctx);
      const where = { AND: [buildScopeWhere(viewer), filters] };
      const [rows, count] = await Promise.all([
        tx.submission.findMany({
          where,
          include,
          orderBy: { createdAt: params.orderBy.param },
          take: params.limit,
          skip: params.offset,
        }),
        tx.submission.count({ where }),
      ]);
      return paginate(rows, params, count);
    },

    async findPackageContexts(
      ctx: TransactionContext,
      names: Array<string>,
    ): Promise<Map<string, PackageContextRecord>> {
      if (names.length === 0) return new Map();
      const packages = await resolveTransaction(ctx).package.findMany({
        where: { name: { in: names } },
        select: {
          name: true,
          author: { select: { id: true, name: true } },
          versions: {
            where: { status: 'published' },
            orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
            take: 1,
            select: { version: true, publishedAt: true, bundleHash: true },
          },
        },
      });
      return new Map(packages.map((pkg) => [pkg.name, pkg]));
    },

    async listReferencedHashes(ctx: TransactionContext): Promise<Set<string>> {
      const rows = await resolveTransaction(ctx).submission.findMany({
        select: { bundleHash: true, lockfileHash: true },
      });
      return new Set(
        rows.flatMap((row) =>
          row.lockfileHash ? [row.bundleHash, row.lockfileHash] : [row.bundleHash],
        ),
      );
    },
  };
}
