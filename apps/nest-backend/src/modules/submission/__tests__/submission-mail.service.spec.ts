import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('#src/lib/mail.ts', () => ({ default: { sendMail: vi.fn() } }));

import type { SubmissionStatus } from '#prisma/index';
import env from '#src/config/env.ts';
import mailDomain from '#src/modules/mail/domain/mail.domain.ts';
import makeMailService from '#src/modules/mail/mail.service.ts';
import type { SubmissionRecord } from '#src/modules/submission/database/submission.repository.ts';
import makeSubmissionMailService from '#src/modules/submission/submission-mail.service.ts';
import type { UserRepository } from '#src/modules/user/database/user.repository.port.ts';
import type { UserEntity } from '#src/modules/user/domain/user.types.ts';
import makeUserService from '#src/modules/user/user.service.ts';
import type { TransactionContext } from '#src/shared/db/transaction.port.ts';
import { mockPort } from '#src/shared/test/mock-port.ts';

function makeUser(overrides: Partial<UserEntity>): UserEntity {
  return {
    id: 'author-1',
    name: 'Author',
    email: 'author@example.test',
    emailVerified: true,
    image: null,
    systemRole: 'user',
    createdAt: new Date(),
    updatedAt: new Date(),
    banned: null,
    banReason: null,
    banExpires: null,
    role: null,
    ...overrides,
  };
}

function makeRecord(
  status: SubmissionStatus,
  overrides: Partial<SubmissionRecord> = {},
): SubmissionRecord {
  return {
    id: 'sub-1',
    status,
    authorId: 'author-1',
    contributors: '',
    name: 'gis',
    version: '1.2.0',
    displayName: 'GIS',
    shortDescription: 'Maps',
    longDescription: 'Maps for models',
    homepage: null,
    license: 'MIT',
    bundleHash: 'a'.repeat(64),
    lockfileHash: null,
    processingResult: null,
    scanResult: null,
    note: null,
    decidedById: null,
    decidedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    author: { id: 'author-1', name: 'Author', banned: null },
    ...overrides,
  };
}

describe('submissionMailService', () => {
  const jobQueue = { sendTx: vi.fn() };
  const userRepository = mockPort<UserRepository>();
  const ctx = Object.create(null) as TransactionContext;
  const service = makeSubmissionMailService({
    mailService: makeMailService({ jobQueue, logger: {} } as never),
    mailDomain: mailDomain(),
    userService: makeUserService({ userRepository } as never),
  } as never);
  const author = makeUser({});
  const moderators = [
    makeUser({ id: 'mod-1', email: 'mod@example.test', systemRole: 'moderator' }),
    makeUser({ id: 'admin-1', email: 'admin@example.test', systemRole: 'admin' }),
  ];

  function listEnqueued(): Array<{ to: string; subject: string; text: string; id: string }> {
    return jobQueue.sendTx.mock.calls.map(([, , content, options]) => ({ ...content, ...options }));
  }

  beforeEach(() => {
    vi.clearAllMocks();
    userRepository.findOneById.mockResolvedValue(author);
    userRepository.findByRoles.mockResolvedValue(moderators);
  });

  it('asks every moderator to review a submission that reaches in_review', async () => {
    await service.notify(makeRecord('in_review'), ctx);

    expect(listEnqueued().map((mail) => mail.to)).toEqual([
      'mod@example.test',
      'admin@example.test',
    ]);
    expect(userRepository.findByRoles).toHaveBeenCalledWith(ctx, ['moderator', 'admin']);
  });

  it.each<[SubmissionStatus, string]>([
    ['approved', 'gis 1.2.0 was approved and published'],
    ['rejected', 'Your submission of gis 1.2.0 was rejected'],
    ['failed', 'Your submission of gis 1.2.0 failed the automated check'],
    ['error', 'Your submission of gis 1.2.0 could not be processed'],
  ])(
    'tells the submitter when the submission is %s',
    async (status, subject) => {
      await service.notify(makeRecord(status, { note: 'Reviewed' }), ctx);

      const [mail, ...rest] = listEnqueued();
      expect(rest).toHaveLength(0);
      expect(mail?.to).toBe('author@example.test');
      expect(mail?.subject).toBe(subject);
      expect(mail?.text).toContain('Reviewed');
      expect(mail?.text).toContain(`${env.frontend.url}/submissions/sub-1`);
    },
  );

  it.each<SubmissionStatus>(['pending', 'processing', 'canceled'])(
    'sends nothing on %s',
    async (status) => {
      await service.notify(makeRecord(status), ctx);

      expect(jobQueue.sendTx).not.toHaveBeenCalled();
    },
  );

  it('skips a submitter without an email', async () => {
    userRepository.findOneById.mockResolvedValue(makeUser({ email: null }));

    await service.notify(makeRecord('approved'), ctx);

    expect(jobQueue.sendTx).not.toHaveBeenCalled();
  });

  it('tells the submitter the submission was received, under one id however often it is sent', async () => {
    await service.received(makeRecord('pending'), ctx);
    await service.received(makeRecord('pending'), ctx);

    const [first, second] = listEnqueued();
    expect(first?.to).toBe('author@example.test');
    expect(first?.subject).toContain('received');
    expect(second?.id).toBe(first?.id);
  });

  it('gives the same id for the same submission, status and recipient and a new one for a new status', async () => {
    await service.notify(makeRecord('approved'), ctx);
    await service.notify(makeRecord('approved'), ctx);
    await service.notify(makeRecord('rejected'), ctx);

    const [first, repeat, rejected] = listEnqueued();
    expect(repeat?.id).toBe(first?.id);
    expect(rejected?.id).not.toBe(first?.id);
  });

  it('gives each moderator a distinct id', async () => {
    await service.notify(makeRecord('in_review'), ctx);

    const [moderator, admin] = listEnqueued();
    expect(moderator?.id).not.toBe(admin?.id);
  });
});
