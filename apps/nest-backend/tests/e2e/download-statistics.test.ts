import { afterEach, expect, it, vi } from 'vitest';
import { DAY_MS } from '#src/shared/utils/consts.ts';
import { createTestDatabase, seedPackage } from '../helpers/database.ts';
import { buildApp } from '../helpers/server.ts';
import { accessLog, telemetryPage } from '../helpers/telemetry.ts';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

it('ranks published packages by completed UTC days after the download worker runs', async ({
  onTestFinished,
}) => {
  const { db, url, close } = await createTestDatabase();
  onTestFinished(close);
  const today = new Date().setUTCHours(0, 0, 0, 0);
  const daysAgo = (days: number) => new Date(today - days * DAY_MS);
  const hash = 'a'.repeat(64);
  const csv = await seedPackage(db, 'csv-tools', hash, daysAgo(40));
  const gis = await seedPackage(db, 'gis-tools', 'b'.repeat(64), daysAgo(35));
  await seedPackage(db, 'arrays', 'c'.repeat(64), daysAgo(2));
  await db.packageDownloadStatistic.createMany({
    data: [
      { packageId: csv, date: daysAgo(30), downloads: 1 },
      { packageId: gis, date: daysAgo(2), downloads: 3 },
      { packageId: gis, date: daysAgo(31), downloads: 10 },
      { packageId: gis, date: daysAgo(0), downloads: 10 },
    ],
  });
  const start = daysAgo(1).getTime();
  vi.stubGlobal(
    'fetch',
    vi.fn(async () =>
      telemetryPage([
        accessLog(hash, start),
        accessLog(hash, start + 1),
        accessLog(hash, start + 61_000),
      ]),
    ),
  );
  const app = await buildApp(url);
  onTestFinished(() => app.close());
  const { boss } = app.diContainer.cradle;
  const queue = 'download-statistics';
  const id = await boss.send(queue, {});
  if (!id) throw new Error('Download job was not queued');
  await expect
    .poll(
      async () => {
        const [job] = await boss.findJobs(queue, { id });
        return job && ['completed', 'retry', 'failed'].includes(job.state);
      },
      { timeout: 15_000 },
    )
    .toBe(true);
  const [job] = await boss.findJobs(queue, { id });
  expect(job?.state, JSON.stringify(job?.output)).toBe('completed');

  async function list(query: string) {
    const response = await app.inject('/api/v1/packages' + query);
    expect(response.statusCode, response.body).toBe(200);
    return response.json<{ count: number; data: { name: string; downloads30d: number }[] }>();
  }
  expect((await list('')).data[0]).toMatchObject({ name: 'arrays', downloads30d: 0 });
  const popular = await list('?sort=popularity');
  expect(popular.data.map(({ name, downloads30d }) => [name, downloads30d])).toEqual([
    ['csv-tools', 3],
    ['gis-tools', 3],
    ['arrays', 0],
  ]);
  const page = await list('?keyword=tools&sort=popularity&limit=1&page=1');
  expect(page.count).toBe(2);
  expect(page.data[0]?.name).toBe('gis-tools');
});
