import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { FastifyBaseLogger } from 'fastify';
import type { PgBoss } from 'pg-boss';
import workersConfig from '#src/config/workers.ts';
import { SubmissionConflictError } from '#src/modules/submission/domain/submission.errors.ts';
import { startSubmissionProcessor } from '#src/workers/submission-processor.ts';

const bossInstance = { work: vi.fn().mockResolvedValue('worker-1') };
const boss = bossInstance as unknown as PgBoss;
const logger = { info: vi.fn(), error: vi.fn() } as unknown as FastifyBaseLogger;

type Handler = (
  jobs: Array<{ id: string; data: { submissionId: string }; signal: AbortSignal }>,
) => Promise<unknown>;

async function start() {
  const submissionProcessingService = {
    process: vi.fn().mockResolvedValue(undefined),
    markErrored: vi.fn().mockResolvedValue(undefined),
  };
  await startSubmissionProcessor({
    boss,
    submissionProcessingService:
      submissionProcessingService as unknown as Dependencies['submissionProcessingService'],
    logger,
  });
  const handler = bossInstance.work.mock.calls[0]![2] as Handler;
  const signal = new AbortController().signal;
  const run = async () => handler([{ id: 'job-1', data: { submissionId: 'sub-1' }, signal }]);
  return { run, signal, submissionProcessingService };
}

describe('startSubmissionProcessor', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('works the process-submission queue with its local concurrency', async () => {
    await start();

    expect(bossInstance.work).toHaveBeenCalledWith(
      'process-submission',
      { localConcurrency: workersConfig.processSubmission.work.localConcurrency },
      expect.any(Function),
    );
  });

  it('processes the job submission with the job signal', async () => {
    const { run, signal, submissionProcessingService } = await start();

    await run();

    expect(submissionProcessingService.process).toHaveBeenCalledExactlyOnceWith('sub-1', signal);
  });

  it('ends the job when the submission was moved by someone else', async () => {
    const { run, submissionProcessingService } = await start();
    submissionProcessingService.process.mockRejectedValue(
      new SubmissionConflictError('sub-1', 'processing'),
    );

    await expect(run()).resolves.toBeUndefined();
  });

  it('lets any other error propagate so pg-boss retries the job', async () => {
    const { run, submissionProcessingService } = await start();
    const error = new Error('processing service unreachable');
    submissionProcessingService.process.mockRejectedValue(error);

    await expect(run()).rejects.toBe(error);
  });
});
