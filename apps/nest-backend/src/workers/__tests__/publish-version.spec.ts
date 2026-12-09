import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { FastifyBaseLogger } from 'fastify';
import type { PgBoss } from 'pg-boss';
import workersConfig from '#src/config/workers.ts';
import { startPublishVersion } from '#src/workers/publish-version.ts';

const bossInstance = { work: vi.fn().mockResolvedValue('worker-1') };
const boss = bossInstance as unknown as PgBoss;
const logger = { info: vi.fn(), error: vi.fn() } as unknown as FastifyBaseLogger;

type Handler = (jobs: Array<{ id: string; data: { versionId: string } }>) => Promise<unknown>;

async function start() {
  const packageService = { publishVersion: vi.fn().mockResolvedValue(undefined) };
  await startPublishVersion({
    boss,
    packageService: packageService as unknown as Dependencies['packageService'],
    logger,
  });
  const handler = bossInstance.work.mock.calls[0]![2] as Handler;
  return { handler, packageService };
}

describe('startPublishVersion', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('works the publish-version queue with its local concurrency', async () => {
    await start();

    expect(bossInstance.work).toHaveBeenCalledWith(
      'publish-version',
      { localConcurrency: workersConfig.publishVersion.work.localConcurrency },
      expect.any(Function),
    );
  });

  it('publishes the version of every job', async () => {
    const { handler, packageService } = await start();

    await handler([
      { id: 'job-1', data: { versionId: 'v-1' } },
      { id: 'job-2', data: { versionId: 'v-2' } },
    ]);

    expect(packageService.publishVersion.mock.calls).toEqual([['v-1'], ['v-2']]);
  });

  it('lets a publish error propagate so pg-boss retries the job', async () => {
    const { handler, packageService } = await start();
    const error = new Error('storage unreachable');
    packageService.publishVersion.mockRejectedValue(error);

    await expect(handler([{ id: 'job-1', data: { versionId: 'v-1' } }])).rejects.toBe(error);
  });
});
