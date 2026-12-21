import assert from 'node:assert/strict';
import { Given, When, Then } from '@cucumber/cucumber';
import { DAY_MS } from '#src/shared/utils/consts.ts';
import { seedPackage, seedVersion } from '../helpers/database.ts';
import { suite, runJob } from '../helpers/server.ts';
import { accessLog, telemetryPage } from '../helpers/telemetry.ts';

const hash = 'a'.repeat(64);
function daysAgo(days: number) {
  return new Date(new Date().setUTCHours(0, 0, 0, 0) - days * DAY_MS);
}

Given('three packages with different publication dates and download histories', async () => {
  const { db } = suite();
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
});

Given('two packages share the same bundle across three releases', async () => {
  const { db } = suite();
  await seedPackage(db, 'csv-tools', hash, daysAgo(4));
  await seedVersion(db, 'csv-tools', {
    version: '2.0.0',
    bundleHash: hash,
    publishedAt: daysAgo(3),
  });
  await seedPackage(db, 'gis-tools', hash, daysAgo(2));
});

When("the daily download job processes yesterday's requests", async () => {
  const { app, external } = suite();
  const { publicBucket } = app.diContainer.cradle;
  const bucket = publicBucket.Name;
  assert.ok(bucket);
  const start = daysAgo(1).getTime();
  external.telemetry = () =>
    telemetryPage(
      [0, 1, 61_000].map((offset) => {
        const log = accessLog(hash, start + offset);
        log.source.bucket = bucket;
        return log;
      }),
    );
  await runJob('download-statistics', {});
});

async function list(query = '') {
  const response = await suite().app.inject('/api/v1/packages' + query);
  assert.equal(response.statusCode, 200);
  assert.doesNotMatch(response.body, /192\.0\.2\.1|requestMetadata|timestampNs/);
  const { count, data } = response.json<{
    count: number;
    data: Array<{ name: string; downloads30d: number }>;
  }>();
  return { count, items: data.map(({ name, downloads30d }) => [name, downloads30d]) };
}

Then('recent and popular packages appear in their respective orders', async () => {
  assert.deepEqual((await list()).items[0], ['arrays', 0]);
  assert.deepEqual((await list('?sort=popularity')).items, [
    ['csv-tools', 3],
    ['gis-tools', 3],
    ['arrays', 0],
  ]);
});

Then('visitors can page through matching packages with counts but no visitor data', async () => {
  assert.deepEqual(await list('?keyword=tools&sort=popularity&limit=1&page=1'), {
    count: 2,
    items: [['gis-tools', 3]],
  });
});

Then('each package receives the same two downloads', async () => {
  assert.deepEqual((await list('?sort=popularity')).items, [
    ['csv-tools', 2],
    ['gis-tools', 2],
  ]);
});
