import { describe, it, expect } from 'vitest';
import { Type } from 'typebox';
import { Value } from 'typebox/value';

import makeSubmissionMapper from '#src/modules/submission/submission.mapper.ts';
import makeSubmissionService from '#src/modules/submission/submission.service.ts';
import { mockPort } from '#src/shared/test/mock-port.ts';
import { mockTransactionManager } from '#src/shared/test/mock-transaction-manager.ts';

const queuedJobSchema = Type.Object(
  { submissionId: Type.String() },
  { additionalProperties: false },
);

describe('process submission job', () => {
  it('keeps the shape queued jobs were sent with', async () => {
    const jobQueue = mockPort<Dependencies['jobQueue']>();
    const fileService = mockPort<Dependencies['fileService']>();
    const packageService = mockPort<Dependencies['packageService']>();
    const submissionRepository = mockPort<Dependencies['submissionRepository']>();
    fileService.upload.mockResolvedValue({ hash: 'a'.repeat(64) });
    packageService.findPublishingHistory.mockResolvedValue({
      nameOwnerId: null,
      nameHasPublished: false,
      authorHasPublished: false,
      versionTaken: false,
    });
    submissionRepository.findAuthor.mockResolvedValue({ id: 'user-1', name: 'Ada', banned: null });
    submissionRepository.countOpen.mockResolvedValue(0);
    submissionRepository.insert.mockImplementation(async (_ctx, data: object) => ({
      ...data,
      lockfileHash: null,
      author: { id: 'user-1', name: 'Ada', banned: null },
    }));
    const service = makeSubmissionService({
      transactionManager: mockTransactionManager(),
      jobQueue,
      fileService,
      packageService,
      submissionRepository,
      submissionMailService: mockPort<Dependencies['submissionMailService']>(),
      submissionMapper: makeSubmissionMapper(),
    } as never);

    await service.create(
      'user-1',
      { name: 'my-extension', version: '1.0.0', contributors: ['Ada'] } as never,
      { filename: 'bundle.zip', buffer: Buffer.from('zip'), contentType: 'application/zip' },
    );

    const job: unknown = jobQueue.sendTx.mock.calls[0]?.[2];
    expect(Value.Check(queuedJobSchema, job)).toBe(true);
  });
});
