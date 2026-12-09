import { describe, it, expect, beforeEach } from 'vitest';
import { generateObjectKey } from '#src/modules/file/domain/object-key.ts';
import type { SubmissionRecord } from '#src/modules/submission/database/submission.repository.ts';
import { SubmissionConflictError } from '#src/modules/submission/domain/submission.errors.ts';
import makeSubmissionProcessingService from '#src/modules/submission/submission-processing.service.ts';
import { mockPort } from '#src/shared/test/mock-port.ts';
import { captureTransactionManager } from '#src/shared/test/capture-transaction-manager.ts';

const bundleHash = 'a'.repeat(64);
const lockfileHash = 'b'.repeat(64);
const bundleKey = generateObjectKey(bundleHash);
const bundleBytes = Buffer.from('zip');

function makeRecord(overrides: Partial<SubmissionRecord> = {}): SubmissionRecord {
  return {
    id: 'submission-1',
    status: 'processing',
    authorId: 'user-1',
    author: { id: 'user-1', name: 'Ada', banned: null },
    contributors: 'Ada',
    name: 'my-extension',
    version: '1.0.0',
    displayName: 'My Extension',
    shortDescription: 'Short',
    longDescription: 'Long',
    homepage: null,
    license: 'MIT',
    bundleHash,
    lockfileHash: null,
    processingResult: null,
    scanResult: null,
    note: null,
    decidedById: null,
    decidedAt: null,
    createdAt: new Date('2026-12-01T00:00:00Z'),
    updatedAt: new Date('2026-12-01T00:00:00Z'),
    ...overrides,
  };
}

function setup({ withScanner = true } = {}) {
  const fileService = mockPort<Dependencies['fileService']>();
  const scanner = mockPort<NonNullable<Dependencies['scanner']>>();
  const processingClient = mockPort<Dependencies['processingClient']>();
  const submissionRepository = mockPort<Dependencies['submissionRepository']>();
  const submissionMailService = mockPort<Dependencies['submissionMailService']>();
  fileService.download.mockResolvedValue({
    blob: bundleBytes,
    contentType: 'application/zip',
    filename: bundleHash,
  });
  fileService.store.mockResolvedValue({ hash: lockfileHash });
  scanner.scan.mockResolvedValue({ infected: false });
  processingClient.process.mockResolvedValue({
    ok: true,
    lockfile: '{"deps":[]}',
    result: { checks: 'passed' },
  });
  submissionRepository.transition.mockImplementation(
    async (_ctx, _id, to: SubmissionRecord['status']) => makeRecord({ status: to }),
  );
  const { transactionManager, contexts } = captureTransactionManager();
  const service = makeSubmissionProcessingService({
    transactionManager,
    fileService,
    scanner: withScanner ? scanner : null,
    processingClient,
    submissionRepository,
    submissionMailService,
  } as never);
  return {
    service,
    contexts,
    fileService,
    scanner,
    processingClient,
    submissionRepository,
    submissionMailService,
  };
}

let deps: ReturnType<typeof setup>;
const signal = new AbortController().signal;

beforeEach(() => {
  deps = setup();
});

function lastTransition(): Array<unknown> {
  return deps.submissionRepository.transition.mock.calls.at(-1) ?? [];
}

describe('submissionProcessingService.process', () => {
  it('scans, validates, stores the lockfile and moves to in_review with its hash', async () => {
    await deps.service.process('submission-1', signal);

    expect(deps.submissionRepository.transition).toHaveBeenNthCalledWith(
      1,
      expect.anything(),
      'submission-1',
      'processing',
    );
    expect(deps.scanner.scan).toHaveBeenCalledWith(bundleBytes, signal);
    expect(deps.processingClient.process).toHaveBeenCalledWith(
      { submissionId: 'submission-1', bundleKey },
      signal,
    );
    expect(deps.fileService.store).toHaveBeenCalledWith(
      Buffer.from('{"deps":[]}'),
      'application/json',
    );
    expect(lastTransition()).toEqual([
      expect.anything(),
      'submission-1',
      'in_review',
      { lockfileHash, processingResult: { checks: 'passed' } },
    ]);
    expect(deps.submissionMailService.notify).toHaveBeenCalledOnce();
  });

  it.each([
    ['in_review', () => {}],
    [
      'failed',
      () =>
        deps.scanner.scan.mockResolvedValue({ infected: true, signature: 'Eicar-Test-Signature' }),
    ],
  ])('moves to %s and emails in one transaction of its own', async (to, arrange) => {
    arrange();

    await deps.service.process('submission-1', signal);

    expect(deps.contexts).toHaveLength(2);
    const [startCtx, applyCtx] = deps.contexts;
    expect(applyCtx).not.toBe(startCtx);
    expect(lastTransition()[0]).toBe(applyCtx);
    expect(lastTransition()[2]).toBe(to);
    expect(deps.submissionMailService.notify.mock.calls[0]?.[1]).toBe(applyCtx);
  });

  it('is a no-op for a canceled or errored submission: no scan, no call, no email', async () => {
    deps.submissionRepository.transition.mockRejectedValue(
      new SubmissionConflictError('submission-1', 'processing'),
    );

    await expect(deps.service.process('submission-1', signal)).rejects.toBeInstanceOf(
      SubmissionConflictError,
    );
    expect(deps.scanner.scan).not.toHaveBeenCalled();
    expect(deps.processingClient.process).not.toHaveBeenCalled();
    expect(deps.submissionMailService.notify).not.toHaveBeenCalled();
  });

  it('propagates the conflict of a cancel between the start and the finish, with no email', async () => {
    deps.submissionRepository.transition
      .mockResolvedValueOnce(makeRecord())
      .mockRejectedValueOnce(new SubmissionConflictError('submission-1', 'in_review'));

    await expect(deps.service.process('submission-1', signal)).rejects.toBeInstanceOf(
      SubmissionConflictError,
    );
    expect(deps.submissionMailService.notify).not.toHaveBeenCalled();
  });

  it('fails an infected bundle with the scan result and never calls the validator', async () => {
    deps.scanner.scan.mockResolvedValue({ infected: true, signature: 'Eicar-Test-Signature' });

    await deps.service.process('submission-1', signal);

    expect(deps.processingClient.process).not.toHaveBeenCalled();
    expect(lastTransition()).toEqual([
      expect.anything(),
      'submission-1',
      'failed',
      {
        scanResult: { infected: true, signature: 'Eicar-Test-Signature' },
        note: 'Rejected by the virus scanner: Eicar-Test-Signature',
      },
    ]);
    expect(deps.submissionMailService.notify).toHaveBeenCalledOnce();
  });

  it('fails a bundle the validator rejects with its result and stores nothing', async () => {
    deps.processingClient.process.mockResolvedValue({
      ok: false,
      result: { reason: 'bad manifest' },
    });

    await deps.service.process('submission-1', signal);

    expect(deps.fileService.store).not.toHaveBeenCalled();
    expect(lastTransition()).toEqual([
      expect.anything(),
      'submission-1',
      'failed',
      { processingResult: { reason: 'bad manifest' }, note: 'Rejected by the validator' },
    ]);
  });

  it('skips the download and scan when no scanner is configured', async () => {
    deps = setup({ withScanner: false });

    await deps.service.process('submission-1', signal);

    expect(deps.fileService.download).not.toHaveBeenCalled();
    expect(deps.processingClient.process).toHaveBeenCalledOnce();
    expect(lastTransition()[2]).toBe('in_review');
  });
});

describe('submissionProcessingService.markErrored', () => {
  it('moves to error with an automated note and emails the submitter', async () => {
    await deps.service.markErrored('submission-1');

    expect(lastTransition()).toEqual([
      expect.anything(),
      'submission-1',
      'error',
      { note: 'Processing gave up after repeated failures' },
    ]);
    expect(deps.submissionMailService.notify).toHaveBeenCalledOnce();
  });

  it('propagates the conflict for a decided or canceled submission, with no email', async () => {
    deps.submissionRepository.transition.mockRejectedValue(
      new SubmissionConflictError('submission-1', 'error'),
    );

    await expect(deps.service.markErrored('submission-1')).rejects.toBeInstanceOf(
      SubmissionConflictError,
    );
    expect(deps.submissionMailService.notify).not.toHaveBeenCalled();
  });
});
