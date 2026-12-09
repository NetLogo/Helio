import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { FastifyBaseLogger } from 'fastify';
import type { PgBoss } from 'pg-boss';
import { SubmissionConflictError } from '#src/modules/submission/domain/submission.errors.ts';
import { startSubmissionDeadLetter } from '#src/workers/submission-dead-letter.ts';

const bossInstance = { work: vi.fn().mockResolvedValue('worker-1') };
const boss = bossInstance as unknown as PgBoss;
const logger = { info: vi.fn(), error: vi.fn() } as unknown as FastifyBaseLogger;

type Handler = (jobs: Array<{ id: string; data: { submissionId: string } }>) => Promise<unknown>;

async function start() {
  const submissionProcessingService = {
    process: vi.fn().mockResolvedValue(undefined),
    markErrored: vi.fn().mockResolvedValue(undefined),
  };
  await startSubmissionDeadLetter({
    boss,
    submissionProcessingService:
      submissionProcessingService as unknown as Dependencies['submissionProcessingService'],
    logger,
  });
  const handler = bossInstance.work.mock.calls[0]!.at(-1) as Handler;
  const run = async () => handler([{ id: 'job-1', data: { submissionId: 'sub-1' } }]);
  return { run, submissionProcessingService };
}

describe('startSubmissionDeadLetter', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('listens on process-submission-dead, not process-submission', async () => {
    await start();

    expect(bossInstance.work).toHaveBeenCalledOnce();
    expect(bossInstance.work.mock.calls[0]![0]).toBe('process-submission-dead');
  });

  it('marks the original submission errored', async () => {
    const { run, submissionProcessingService } = await start();

    await run();

    expect(submissionProcessingService.markErrored).toHaveBeenCalledExactlyOnceWith('sub-1');
    expect(submissionProcessingService.process).not.toHaveBeenCalled();
  });

  it('ends the job when the submission was moved by someone else', async () => {
    const { run, submissionProcessingService } = await start();
    submissionProcessingService.markErrored.mockRejectedValue(
      new SubmissionConflictError('sub-1', 'error'),
    );

    await expect(run()).resolves.toBeUndefined();
  });

  it('lets any other error propagate so pg-boss retries the job', async () => {
    const { run, submissionProcessingService } = await start();
    const error = new Error('database unreachable');
    submissionProcessingService.markErrored.mockRejectedValue(error);

    await expect(run()).rejects.toBe(error);
  });
});
