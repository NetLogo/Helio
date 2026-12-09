import { describe, expect, it, vi } from 'vitest';

vi.mock('#src/lib/mail.ts', () => ({ default: { sendMail: vi.fn() } }));

import mailDomain from '#src/modules/mail/domain/mail.domain.ts';
import makeMailService from '#src/modules/mail/mail.service.ts';
import type { SubmissionRecord } from '#src/modules/submission/database/submission.repository.ts';
import makeSubmissionMailService from '#src/modules/submission/submission-mail.service.ts';
import type { UserRepository } from '#src/modules/user/database/user.repository.port.ts';
import makeUserService from '#src/modules/user/user.service.ts';
import type { TransactionContext } from '#src/shared/db/transaction.port.ts';
import { mockPort } from '#src/shared/test/mock-port.ts';

describe('submission mail job id namespace', () => {
  it('keeps the ids of mails already queued, so a repeat still deduplicates', async () => {
    const jobQueue = { sendTx: vi.fn() };
    const userRepository = mockPort<UserRepository>();
    userRepository.findOneById.mockResolvedValue({
      id: 'author-1',
      name: 'Author',
      email: 'author@example.test',
    });
    const service = makeSubmissionMailService({
      mailService: makeMailService({ jobQueue, logger: {} } as never),
      mailDomain: mailDomain(),
      userService: makeUserService({ userRepository } as never),
    } as never);
    const record = {
      id: 'sub-1',
      status: 'approved',
      authorId: 'author-1',
      name: 'gis',
      version: '1.2.0',
      note: null,
      author: { id: 'author-1', name: 'Author', banned: null },
    } as SubmissionRecord;

    await service.notify(record, Object.create(null) as TransactionContext);

    expect(jobQueue.sendTx.mock.calls[0]?.[3]).toEqual({
      id: 'a2aae533-4bca-5167-9d66-3f401faefd3c',
    });
  });
});
