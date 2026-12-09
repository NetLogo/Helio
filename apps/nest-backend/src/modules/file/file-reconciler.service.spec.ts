import { describe, it, expect, beforeEach } from 'vitest';
import workersConfig from '#src/config/workers.ts';
import { generateObjectKey } from '#src/modules/file/domain/object-key.ts';
import makeFileReconcilerService from '#src/modules/file/file-reconciler.service.ts';
import type { StoredObject } from '#src/modules/file/file.service.ts';
import type { VersionObjects } from '#src/modules/package/database/package.repository.ts';
import type { TransactionContext, TransactionManager } from '#src/shared/db/transaction.port.ts';
import { HOUR_MS } from '#src/shared/utils/consts.ts';
import { mockPort } from '#src/shared/test/mock-port.ts';

const now = new Date('2026-12-09T03:30:00Z');
const old = new Date(now.getTime() - workersConfig.fileReconciler.graceMs - HOUR_MS);
const fresh = new Date(now.getTime() - HOUR_MS);

const hash = (char: string): string => char.repeat(64);

function makeVersion(overrides: Partial<VersionObjects> = {}): VersionObjects {
  return {
    id: 'version-1',
    status: 'published',
    bundleHash: hash('a'),
    lockfileHash: hash('b'),
    createdAt: old,
    ...overrides,
  };
}

function storedObject(objectHash: string, lastModified: Date = old): StoredObject {
  return { hash: objectHash, lastModified };
}

function setup() {
  const state = { inTransaction: false, storageCallsInTransaction: 0 };
  const transactionManager: TransactionManager = {
    async run<T>(fn: (ctx: TransactionContext) => Promise<T>): Promise<T> {
      state.inTransaction = true;
      try {
        return await fn(Object.create(null) as TransactionContext);
      } finally {
        state.inTransaction = false;
      }
    },
  };
  const fileService = mockPort<Dependencies['fileService']>();
  const packageRepository = mockPort<Dependencies['packageRepository']>();
  const submissionRepository = mockPort<Dependencies['submissionRepository']>();
  const jobQueue = mockPort<Dependencies['jobQueue']>();

  const recordStorageCall = (): void => {
    if (state.inTransaction) state.storageCallsInTransaction += 1;
  };
  fileService.existsPublic.mockImplementation(async () => {
    recordStorageCall();
    return true;
  });
  fileService.listPublic.mockImplementation(async () => {
    recordStorageCall();
    return [];
  });
  fileService.listPrivate.mockImplementation(async () => {
    recordStorageCall();
    return [];
  });
  fileService.headPrivate.mockImplementation(async () => {
    recordStorageCall();
    return { lastModified: old };
  });
  fileService.deletePublic.mockImplementation(async () => recordStorageCall());
  fileService.delete.mockImplementation(async () => recordStorageCall());
  packageRepository.listReferencedHashes.mockResolvedValue([]);
  submissionRepository.listReferencedHashes.mockResolvedValue(new Set());
  jobQueue.sendTx.mockResolvedValue('job-1');

  const service = makeFileReconcilerService({
    transactionManager,
    jobQueue,
    fileService,
    packageRepository,
    submissionRepository,
  } as never);
  return { service, state, fileService, packageRepository, submissionRepository, jobQueue };
}

let deps: ReturnType<typeof setup>;

beforeEach(() => {
  deps = setup();
});

describe('fileReconcilerService.reconcile', () => {
  it('never deletes an object referenced by a published version', async () => {
    deps.packageRepository.listReferencedHashes.mockResolvedValue([makeVersion()]);
    deps.fileService.listPublic.mockResolvedValue([
      storedObject(hash('a')),
      storedObject(hash('b')),
    ]);
    deps.fileService.listPrivate.mockResolvedValue([
      storedObject(hash('a')),
      storedObject(hash('b')),
    ]);

    await deps.service.reconcile(now);

    expect(deps.fileService.deletePublic).not.toHaveBeenCalled();
    expect(deps.fileService.delete).not.toHaveBeenCalled();
  });

  it('deletes a public object no published or pending version references', async () => {
    deps.packageRepository.listReferencedHashes.mockResolvedValue([
      makeVersion({
        id: 'version-2',
        status: 'unpublished',
        bundleHash: hash('c'),
        lockfileHash: hash('d'),
      }),
      makeVersion({
        id: 'version-3',
        status: 'pending',
        bundleHash: hash('e'),
        lockfileHash: hash('f'),
        createdAt: fresh,
      }),
    ]);
    deps.fileService.listPublic.mockResolvedValue([
      storedObject(hash('c')),
      storedObject(hash('e')),
      storedObject(hash('9')),
    ]);

    const counts = await deps.service.reconcile(now);

    expect(deps.fileService.deletePublic.mock.calls).toEqual([
      [generateObjectKey(hash('c'))],
      [generateObjectKey(hash('9'))],
    ]);
    expect(counts.purgedPublic).toBe(2);
  });

  it('never touches an object younger than the grace period even without a row', async () => {
    deps.fileService.listPublic.mockResolvedValue([storedObject(hash('c'), fresh)]);
    deps.fileService.listPrivate.mockResolvedValue([storedObject(hash('c'), fresh)]);

    const counts = await deps.service.reconcile(now);

    expect(deps.fileService.deletePublic).not.toHaveBeenCalled();
    expect(deps.fileService.delete).not.toHaveBeenCalled();
    expect(counts).toEqual({ requeued: 0, purgedPublic: 0, purgedPrivate: 0 });
  });

  it('deletes a private object past the grace period that no version or submission references', async () => {
    deps.packageRepository.listReferencedHashes.mockResolvedValue([
      makeVersion({ status: 'unpublished' }),
    ]);
    deps.submissionRepository.listReferencedHashes.mockResolvedValue(new Set([hash('c')]));
    deps.fileService.listPrivate.mockResolvedValue([
      storedObject(hash('a')),
      storedObject(hash('b')),
      storedObject(hash('c')),
      storedObject(hash('d')),
    ]);

    const counts = await deps.service.reconcile(now);

    expect(deps.fileService.delete.mock.calls).toEqual([[generateObjectKey(hash('d'))]]);
    expect(counts.purgedPrivate).toBe(1);
  });

  it('keeps a listed orphan that a new create re-put before the delete', async () => {
    deps.fileService.listPrivate.mockResolvedValue([
      storedObject(hash('c')),
      storedObject(hash('d')),
    ]);
    deps.fileService.headPrivate.mockImplementation(async (key: string) =>
      key === generateObjectKey(hash('c')) ? { lastModified: fresh } : { lastModified: old },
    );

    const counts = await deps.service.reconcile(now);

    expect(deps.fileService.delete.mock.calls).toEqual([[generateObjectKey(hash('d'))]]);
    expect(counts.purgedPrivate).toBe(1);
  });

  it('skips a listed orphan that is already gone', async () => {
    deps.fileService.listPrivate.mockResolvedValue([storedObject(hash('c'))]);
    deps.fileService.headPrivate.mockResolvedValue(null);

    const counts = await deps.service.reconcile(now);

    expect(deps.fileService.delete).not.toHaveBeenCalled();
    expect(counts.purgedPrivate).toBe(0);
  });

  it('copies again a published version whose public object is missing', async () => {
    deps.packageRepository.listReferencedHashes.mockResolvedValue([makeVersion()]);
    deps.fileService.existsPublic.mockImplementation(
      async (key: string) => key !== generateObjectKey(hash('b')),
    );

    const counts = await deps.service.reconcile(now);

    expect(deps.jobQueue.sendTx).toHaveBeenCalledTimes(1);
    expect(deps.jobQueue.sendTx).toHaveBeenCalledWith(
      expect.anything(),
      workersConfig.publishVersion.queueName,
      { versionId: 'version-1' },
      { singletonKey: 'version-1' },
    );
    expect(counts.requeued).toBe(1);
  });

  it('enqueues a stale pending version once and leaves a young or unpublished one alone', async () => {
    deps.packageRepository.listReferencedHashes.mockResolvedValue([
      makeVersion({ id: 'stale', status: 'pending', createdAt: old }),
      makeVersion({ id: 'young', status: 'pending', createdAt: fresh }),
      makeVersion({ id: 'gone', status: 'unpublished' }),
    ]);
    deps.fileService.existsPublic.mockResolvedValue(false);

    const counts = await deps.service.reconcile(now);

    expect(deps.jobQueue.sendTx.mock.calls.map((call) => call[2])).toEqual([
      { versionId: 'stale' },
    ]);
    expect(deps.fileService.existsPublic).not.toHaveBeenCalled();
    expect(counts.requeued).toBe(1);
  });

  it('makes no storage call inside the read transaction', async () => {
    deps.packageRepository.listReferencedHashes.mockResolvedValue([
      makeVersion(),
      makeVersion({
        id: 'version-2',
        status: 'pending',
        bundleHash: hash('c'),
        lockfileHash: hash('d'),
      }),
    ]);
    deps.fileService.listPublic.mockImplementation(async () => {
      if (deps.state.inTransaction) deps.state.storageCallsInTransaction += 1;
      return [storedObject(hash('9'))];
    });
    deps.fileService.listPrivate.mockImplementation(async () => {
      if (deps.state.inTransaction) deps.state.storageCallsInTransaction += 1;
      return [storedObject(hash('8'))];
    });

    await deps.service.reconcile(now);

    expect(deps.fileService.existsPublic).toHaveBeenCalled();
    expect(deps.fileService.deletePublic).toHaveBeenCalled();
    expect(deps.fileService.delete).toHaveBeenCalled();
    expect(deps.state.storageCallsInTransaction).toBe(0);
  });
});
