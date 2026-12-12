import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { SubmissionStatus } from '#prisma/index';
import makeSubmissionRepository from '#src/modules/submission/database/submission.repository.ts';
import { submissionTransitions } from '#src/modules/submission/domain/submission-state.ts';
import { SubmissionConflictError } from '#src/modules/submission/domain/submission.errors.ts';
import type { Viewer } from '#src/modules/submission/domain/submission.types.ts';
import type { TransactionContext } from '#src/shared/db/transaction.port.ts';

const submission = {
  updateMany: vi.fn(),
  findUniqueOrThrow: vi.fn(),
  findFirst: vi.fn(),
  findMany: vi.fn(),
  count: vi.fn(),
  create: vi.fn(),
};
const userDelegate = { findUniqueOrThrow: vi.fn() };
const packageDelegate = { findMany: vi.fn() };

vi.mock('#src/shared/db/prisma-transaction.manager.ts', async (importOriginal) => {
  const actual = await importOriginal<object>();
  return {
    ...actual,
    resolveTransaction: () => ({ submission, user: userDelegate, package: packageDelegate }),
  };
});

const ctx = {} as TransactionContext;
const repository = makeSubmissionRepository();
const user: Viewer = { id: 'user-1', systemRole: 'user' };
const moderator: Viewer = { id: 'moderator-1', systemRole: 'moderator' };
const page = {
  limit: 20,
  page: 0,
  offset: 0,
  orderBy: { field: 'createdAt', param: 'desc' as const },
};

beforeEach(() => {
  vi.resetAllMocks();
});

describe('submissionRepository.findAuthor', () => {
  it('reads the author with the same fields a submission record carries', async () => {
    const author = { id: 'user-1', name: 'Ada', banned: true };
    userDelegate.findUniqueOrThrow.mockResolvedValue(author);

    await expect(repository.findAuthor(ctx, 'user-1')).resolves.toBe(author);
    expect(userDelegate.findUniqueOrThrow).toHaveBeenCalledWith({
      where: { id: 'user-1' },
      select: { id: true, name: true, banned: true },
    });
  });
});

describe('submissionRepository.transition', () => {
  it.each(
    Object.entries(submissionTransitions) as Array<[SubmissionStatus, Array<SubmissionStatus>]>,
  )('moves to %s only from the sources the state table allows', async (to, sources) => {
    submission.updateMany.mockResolvedValue({ count: 1 });
    submission.findUniqueOrThrow.mockResolvedValue({ id: 'sub-1', status: to });

    const record = await repository.transition(ctx, 'sub-1', to, {
      decidedById: 'moderator-1',
    });

    expect(submission.updateMany).toHaveBeenCalledWith({
      where: { id: 'sub-1', status: { in: sources } },
      data: { decidedById: 'moderator-1', status: to },
    });
    expect(record).toEqual({ id: 'sub-1', status: to });
  });

  it('throws SubmissionConflictError and reads nothing back when no row is in an allowed source', async () => {
    submission.updateMany.mockResolvedValue({ count: 0 });

    await expect(repository.transition(ctx, 'sub-1', 'approved')).rejects.toBeInstanceOf(
      SubmissionConflictError,
    );
    expect(submission.updateMany).toHaveBeenCalledTimes(1);
    expect(submission.findUniqueOrThrow).not.toHaveBeenCalled();
  });
});

describe('submissionRepository.cancel', () => {
  it("puts the author in the WHERE, so another user's cancel is a conflict", async () => {
    submission.updateMany.mockResolvedValue({ count: 0 });

    await expect(repository.cancel(ctx, 'sub-1', 'user-2')).rejects.toBeInstanceOf(
      SubmissionConflictError,
    );
    expect(submission.updateMany).toHaveBeenCalledWith({
      where: {
        authorId: 'user-2',
        id: 'sub-1',
        status: { in: ['pending', 'processing', 'in_review'] },
      },
      data: { status: 'canceled' },
    });
    expect(submission.findUniqueOrThrow).not.toHaveBeenCalled();
  });
});

describe('submissionRepository.cancelOpenByAuthor', () => {
  it('cancels pending, processing and in_review submissions only', async () => {
    submission.updateMany.mockResolvedValue({ count: 2 });

    await repository.cancelOpenByAuthor(ctx, 'user-1');

    expect(submission.updateMany).toHaveBeenCalledWith({
      where: { authorId: 'user-1', status: { in: ['pending', 'processing', 'in_review'] } },
      data: { status: 'canceled' },
    });
  });
});

describe('submissionRepository.countOpen', () => {
  it.each([{ authorId: 'user-1' }, { name: 'my-extension' }])(
    'counts open statuses only by %o',
    async (by) => {
      submission.count.mockResolvedValue(3);

      await expect(repository.countOpen(ctx, by)).resolves.toBe(3);
      expect(submission.count).toHaveBeenCalledWith({
        where: { ...by, status: { in: ['pending', 'processing', 'in_review'] } },
      });
    },
  );
});

describe('submissionRepository.list', () => {
  beforeEach(() => {
    submission.findMany.mockResolvedValue([]);
    submission.count.mockResolvedValue(0);
  });

  it("keeps a user's own scope when they filter by another author", async () => {
    await repository.list(ctx, user, { authorId: 'user-2' }, page);

    const where = { AND: [{ authorId: 'user-1' }, { authorId: 'user-2' }] };
    expect(submission.findMany.mock.calls[0]![0].where).toEqual(where);
    expect(submission.count).toHaveBeenCalledWith({ where });
  });

  it("lets a moderator see and filter every author's submissions", async () => {
    await repository.list(ctx, moderator, { authorId: 'user-2' }, page);

    expect(submission.findMany.mock.calls[0]![0].where).toEqual({
      AND: [{}, { authorId: 'user-2' }],
    });
  });

  it('pages newest first', async () => {
    submission.findMany.mockResolvedValue([{ id: 'sub-1' }]);
    submission.count.mockResolvedValue(41);

    const result = await repository.list(ctx, user, {}, { ...page, page: 2, offset: 40 });

    expect(submission.findMany.mock.calls[0]![0]).toMatchObject({
      orderBy: { createdAt: 'desc' },
      take: 20,
      skip: 40,
    });
    expect(result).toEqual({ count: 41, limit: 20, page: 2, data: [{ id: 'sub-1' }] });
  });
});

describe('submissionRepository.list order', () => {
  it('pages oldest first when the params ask for ascending order', async () => {
    submission.findMany.mockResolvedValue([]);
    submission.count.mockResolvedValue(0);

    await repository.list(
      ctx,
      moderator,
      { status: 'in_review' },
      {
        ...page,
        orderBy: { field: 'createdAt', param: 'asc' },
      },
    );

    expect(submission.findMany.mock.calls[0]![0]).toMatchObject({ orderBy: { createdAt: 'asc' } });
  });
});

describe('submissionRepository.findPackageContexts', () => {
  it('reads nothing for no names', async () => {
    await expect(repository.findPackageContexts(ctx, [])).resolves.toEqual(new Map());
    expect(packageDelegate.findMany).not.toHaveBeenCalled();
  });

  it('reads every name in one query, keeping only the newest published version', async () => {
    const pkg = {
      name: 'csv-tools',
      author: { id: 'user-1', name: 'Ada' },
      versions: [{ version: '1.1.0', publishedAt: new Date(), bundleHash: 'a'.repeat(64) }],
    };
    packageDelegate.findMany.mockResolvedValue([pkg]);

    const contexts = await repository.findPackageContexts(ctx, ['csv-tools', 'text-tools']);

    expect(packageDelegate.findMany).toHaveBeenCalledOnce();
    expect(packageDelegate.findMany.mock.calls[0]![0]).toMatchObject({
      where: { name: { in: ['csv-tools', 'text-tools'] } },
      select: {
        versions: {
          where: { status: 'published' },
          orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
          take: 1,
        },
      },
    });
    expect(contexts.get('csv-tools')).toBe(pkg);
    expect(contexts.has('text-tools')).toBe(false);
  });
});

describe('submissionRepository.findById', () => {
  it("scopes a user's read to their own submissions", async () => {
    submission.findFirst.mockResolvedValue(null);

    await expect(repository.findById(ctx, user, 'sub-1')).resolves.toBeNull();
    expect(submission.findFirst.mock.calls[0]![0].where).toEqual({
      AND: [{ authorId: 'user-1' }, { id: 'sub-1' }],
    });
  });

  it('reads any submission for a moderator', async () => {
    await repository.findById(ctx, moderator, 'sub-1');

    expect(submission.findFirst.mock.calls[0]![0].where).toEqual({ AND: [{}, { id: 'sub-1' }] });
  });
});

describe('submissionRepository.listReferencedHashes', () => {
  it('collects every bundle hash and every stored lockfile hash', async () => {
    submission.findMany.mockResolvedValue([
      { bundleHash: 'a', lockfileHash: 'b' },
      { bundleHash: 'c', lockfileHash: null },
    ]);

    await expect(repository.listReferencedHashes(ctx)).resolves.toEqual(new Set(['a', 'b', 'c']));
  });
});
