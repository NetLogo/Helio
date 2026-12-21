import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest';
import { makeCloudflareService } from '#src/modules/cloudflare/cloudflare.service.ts';
import makeRepository from '#src/modules/download-statistics/download-statistics.repository.ts';
import makeService from '#src/modules/download-statistics/download-statistics.service.ts';
import makeTransactionManager from '#src/shared/db/prisma-transaction.manager.ts';
import { DAY_MS } from '#src/shared/utils/consts.ts';
import { createTestDatabase, seedPackage } from '../helpers/database.ts';
import { accessLog, telemetryPage } from '../helpers/telemetry.ts';

const hash = 'a'.repeat(64);
const start = new Date().setUTCHours(0, 0, 0, 0) - DAY_MS;
const date = new Date(start);
let database: Awaited<ReturnType<typeof createTestDatabase>>;
let packageId: string;

beforeAll(async () => {
  database = await createTestDatabase();
  packageId = await seedPackage(database.db, 'csv-tools', hash, new Date(start - DAY_MS));
}, 30_000);

afterAll(() => database?.close());
afterEach(() => vi.unstubAllGlobals());

function repository() {
  return makeRepository({ transactionManager: makeTransactionManager({ db: database.db }) });
}

it('replays paginated telemetry without adding retries, lockfiles or small ranges', async () => {
  const service = makeService({
    cloudflareService: makeCloudflareService({
      accountId: 'test',
      apiToken: 'mock',
      bucket: 'nest-public',
    }),
    downloadStatisticsRepository: repository(),
  });
  if (!service) throw new Error('Expected download tracking');
  const first = Array.from({ length: 2000 }, (_, i) => accessLog(hash, start + i));
  const last = [
    accessLog(hash, start - 1),
    accessLog(hash, start + 62_000, 80),
    accessLog(hash, start + 123_000, 79),
    accessLog('f'.repeat(64), start + 124_000),
  ];
  const fetch = vi.fn<typeof globalThis.fetch>();
  vi.stubGlobal('fetch', fetch);
  for (let i = 0; i < 2; i++) {
    fetch.mockResolvedValueOnce(telemetryPage(first)).mockResolvedValueOnce(telemetryPage(last));
    await service.aggregateDaily(date);
    expect(await database.db.packageDownloadStatistic.findMany()).toEqual([
      { packageId, date, downloads: 1 },
    ]);
  }

  fetch
    .mockResolvedValueOnce(telemetryPage(first))
    .mockResolvedValueOnce(new Response(null, { status: 429 }));
  await expect(service.aggregateDaily(date)).rejects.toThrow('429');
  expect(await database.db.packageDownloadStatistic.findMany()).toEqual([
    { packageId, date, downloads: 1 },
  ]);
});

it('rolls back invalid replacement counts and removes zero days on a successful empty rerun', async () => {
  const day = new Date(start - DAY_MS);
  const repo = repository();
  await repo.replaceDailyCounts(day, new Map([[packageId, 7]]));
  await expect(repo.replaceDailyCounts(day, new Map([[packageId, 0]]))).rejects.toThrow();
  const rows = () => database.db.packageDownloadStatistic.findMany({ where: { date: day } });
  expect(await rows()).toEqual([{ packageId, date: day, downloads: 7 }]);
  await repo.replaceDailyCounts(day, new Map());
  expect(await rows()).toEqual([]);
});
