import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { FastifyBaseLogger } from 'fastify';
import type { PgBoss } from 'pg-boss';
import { startFileReconciler } from '#src/workers/file-reconciler.ts';

const bossInstance = {
  work: vi.fn().mockResolvedValue('worker-1'),
  schedule: vi.fn().mockResolvedValue(undefined),
};
const boss = bossInstance as unknown as PgBoss;
const logger = { info: vi.fn(), error: vi.fn() } as unknown as FastifyBaseLogger;

type Handler = () => Promise<unknown>;

async function start() {
  const counts = { requeued: 1, purgedPublic: 2, purgedPrivate: 3 };
  const fileReconcilerService = { reconcile: vi.fn().mockResolvedValue(counts) };
  await startFileReconciler({
    boss,
    fileReconcilerService:
      fileReconcilerService as unknown as Dependencies['fileReconcilerService'],
    logger,
  });
  const handler = bossInstance.work.mock.calls[0]![1] as Handler;
  return { handler, fileReconcilerService, counts };
}

describe('startFileReconciler', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('schedules the file-reconciler queue daily at 03:30 in the pg-boss default zone, UTC', async () => {
    await start();

    expect(bossInstance.work).toHaveBeenCalledWith('file-reconciler', expect.any(Function));
    expect(bossInstance.schedule).toHaveBeenCalledWith('file-reconciler', '30 3 * * *');
  });

  it('reconciles at the current time and logs the counts', async () => {
    const { handler, fileReconcilerService, counts } = await start();
    const before = Date.now();

    await handler();

    const now = fileReconcilerService.reconcile.mock.calls[0]![0] as Date;
    expect(now.getTime()).toBeGreaterThanOrEqual(before);
    expect(now.getTime()).toBeLessThanOrEqual(Date.now());
    expect(logger.info).toHaveBeenCalledWith(counts, 'Reconciled files');
  });

  it('lets a reconcile error propagate so pg-boss retries the job', async () => {
    const { handler, fileReconcilerService } = await start();
    const error = new Error('storage unreachable');
    fileReconcilerService.reconcile.mockRejectedValue(error);

    await expect(handler()).rejects.toBe(error);
  });
});
