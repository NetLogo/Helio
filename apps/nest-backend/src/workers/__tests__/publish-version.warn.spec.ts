import { describe, it, expect } from 'vitest';
import { Type } from 'typebox';
import { Value } from 'typebox/value';

import makePackageService from '#src/modules/package/package.service.ts';
import { mockPort } from '#src/shared/test/mock-port.ts';
import { mockTransactionManager } from '#src/shared/test/mock-transaction-manager.ts';

const queuedJobSchema = Type.Object({ versionId: Type.String() }, { additionalProperties: false });

describe('publish version job', () => {
  it('keeps the shape queued jobs were sent with', async () => {
    const jobQueue = mockPort<Dependencies['jobQueue']>();
    const packageRepository = mockPort<Dependencies['packageRepository']>();
    packageRepository.ensurePackage.mockResolvedValue({ id: 'package-1' });
    packageRepository.insertVersion.mockResolvedValue('version-1');
    const service = makePackageService({
      transactionManager: mockTransactionManager(),
      jobQueue,
      packageRepository,
    } as never);

    await service.publish(
      Object.create(null) as never,
      {
        name: 'my-extension',
        authorId: 'user-1',
        version: '1.0.0',
      } as never,
    );

    const job: unknown = jobQueue.sendTx.mock.calls[0]?.[2];
    expect(Value.Check(queuedJobSchema, job)).toBe(true);
    expect(job).toEqual({ versionId: 'version-1' });
  });
});
