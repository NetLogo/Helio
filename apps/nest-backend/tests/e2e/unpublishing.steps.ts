import assert from 'node:assert/strict';
import { Given, Then, When } from '@cucumber/cucumber';
import type { Resolution } from '#src/modules/package/domain/package.types.ts';
import type { PackageDetailResponseDto } from '#src/modules/package/dtos/package.response.dto.ts';
import { DAY_MS } from '#src/shared/utils/consts.ts';
import { signIn } from '../helpers/auth.ts';
import { publishFixture } from '../helpers/package.ts';
import { suite } from '../helpers/server.ts';
import { uploadSubmission } from '../helpers/submission.ts';

type WithdrawalWorld = {
  moderator: string;
  owner: Awaited<ReturnType<typeof signIn>>;
  latest: { bundleUrl: string; lockfileUrl: string };
};

Given('a moderator is signed in to withdraw releases', async function (this: WithdrawalWorld) {
  const { app, db } = suite();
  this.moderator = (await signIn(app, db, 'moderator')).cookie;
});

When(
  'the moderator withdraws {string} version {string}',
  async function (this: WithdrawalWorld, name: string, version: string) {
    const response = await suite().app.inject({
      method: 'POST',
      url: '/api/v1/packages/' + name + '/versions/' + version + '/unpublish',
      headers: { cookie: this.moderator },
    });
    assert.equal(response.statusCode, 204);
  },
);

async function resolve(name: string, version: string) {
  const response = await suite().app.inject({
    method: 'POST',
    url: '/api/v1/resolve',
    payload: { specs: [{ name }, { name, version }] },
  });
  assert.equal(response.statusCode, 200);
  return response.json<{ results: Array<Resolution> }>().results;
}

async function checkDownload(url: string, status: number) {
  const response = await fetch(url);
  await response.arrayBuffer();
  assert.equal(response.status, status);
}

Given('the two latest map releases are downloadable', async function (this: WithdrawalWorld) {
  await publishFixture(suite(), 'maps', '1.0.0');
  await publishFixture(suite(), 'maps', '1.1.0');
  this.latest = (
    await suite().app.inject('/api/v1/packages/maps')
  ).json<PackageDetailResponseDto>().latest;
  await checkDownload(this.latest.bundleUrl, 200);
  await checkDownload(this.latest.lockfileUrl, 200);
});

Then('the previous map release is offered in discovery and resolution', async () => {
  const { app } = suite();
  const detail = (await app.inject('/api/v1/packages/maps')).json<PackageDetailResponseDto>();
  assert.equal(detail.latest.version, '1.0.0');
  assert.equal(detail.versions.length, 1);
  assert.equal((await app.inject('/api/v1/packages/maps/versions/1.1.0')).statusCode, 404);
  const [latest, pin] = await resolve('maps', '1.1.0');
  assert.equal(latest?.resolved?.version, '1.0.0');
  assert.equal(pin?.status, 'unpublished');
});

Then('the withdrawn ZIP and lockfile are no longer public', async function (this: WithdrawalWorld) {
  await checkDownload(this.latest.bundleUrl, 404);
  await checkDownload(this.latest.lockfileUrl, 404);
});

Given('two packages publish the same ZIP', async function (this: WithdrawalWorld) {
  await publishFixture(suite(), 'original', '1.2.0');
  await publishFixture(suite(), 'companion', '1.2.0');
  this.latest = (
    await suite().app.inject('/api/v1/packages/companion')
  ).json<PackageDetailResponseDto>().latest;
});

Then('the other package still serves the ZIP', async function (this: WithdrawalWorld) {
  await checkDownload(this.latest.bundleUrl, 200);
});

Then('the shared ZIP is no longer public', async function (this: WithdrawalWorld) {
  await checkDownload(this.latest.bundleUrl, 404);
});

Given('a package with a single release has 17 downloads', async function (this: WithdrawalWorld) {
  const { app, db } = suite();
  this.owner = await signIn(app, db);
  const { packageId } = await publishFixture(suite(), 'restored', '1.0.0', this.owner.id);
  await db.packageDownloadStatistic.create({
    data: { packageId, date: new Date(Date.now() - DAY_MS), downloads: 17 },
  });
});

Then('the package disappears from discovery and cannot be installed', async () => {
  const { app } = suite();
  assert.equal((await app.inject('/api/v1/packages?keyword=restored')).json().count, 0);
  assert.equal((await app.inject('/api/v1/packages/restored')).statusCode, 404);
  const [latest, pin] = await resolve('restored', '1.0.0');
  assert.equal(latest?.status, 'unpublished');
  assert.equal(pin?.status, 'unpublished');
});

Then(
  'neither the original version nor the package name can be claimed again',
  async function (this: WithdrawalWorld) {
    const { app, db } = suite();
    const other = await signIn(app, db);
    const reuse = await uploadSubmission(app, this.owner.cookie, 'restored', { version: '1.0' });
    const takeover = await uploadSubmission(app, other.cookie, 'restored', { version: '2.0.0' });
    assert.equal(reuse.statusCode, 409);
    assert.equal(takeover.statusCode, 409);
  },
);

Then('a subsequent release retains the 17 downloads', async function (this: WithdrawalWorld) {
  await publishFixture(suite(), 'restored', '1.1.0', this.owner.id);
  const list = await suite().app.inject('/api/v1/packages?keyword=restored');
  assert.equal(list.json().data[0].downloads30d, 17);
});
