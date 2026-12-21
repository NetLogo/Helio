import Fastify from 'fastify';
import { PgBoss } from 'pg-boss';
import { afterAll, beforeAll, expect, it } from 'vitest';
import makeTransactionManager from '#src/shared/db/prisma-transaction.manager.ts';
import makeJobQueue from '#src/shared/jobs/pg-boss.job-queue.ts';
import { startDownloadStatistics } from '#src/workers/download-statistics.ts';
import { createTestDatabase } from '../helpers/database.ts';

let database: Awaited<ReturnType<typeof createTestDatabase>>;
let boss: PgBoss;

beforeAll(async () => {
  database = await createTestDatabase();
  boss = new PgBoss({ connectionString: database.url });
  await boss.start();
}, 30_000);

afterAll(async () => {
  try {
    await boss?.stop();
  } finally {
    await database?.close();
  }
});

it('only queues publication when the surrounding transaction commits', async () => {
  const { db } = database;
  const transactions = makeTransactionManager({ db });
  const jobs = makeJobQueue({ db, boss });
  const queue = 'publish-version';
  await boss.createQueue(queue);
  await expect(
    transactions.run(async (ctx) => {
      await jobs.sendTx(ctx, queue, { versionId: 'aborted' });
      throw new Error('Abort publication');
    }),
  ).rejects.toThrow('Abort publication');
  await transactions.run((ctx) => jobs.sendTx(ctx, queue, { versionId: 'approved' }));
  expect((await boss.findJobs(queue)).map((job) => job.data)).toEqual([{ versionId: 'approved' }]);
});

it('removes an existing daily schedule when tracking is disabled', async () => {
  const queue = 'download-statistics';
  await boss.createQueue(queue);
  await boss.schedule(queue, '0 1 * * *');
  expect(await boss.getSchedules(queue)).toHaveLength(1);
  await startDownloadStatistics({ boss, downloadStatisticsService: null, logger: Fastify().log });
  expect(await boss.getSchedules(queue)).toHaveLength(0);
});
