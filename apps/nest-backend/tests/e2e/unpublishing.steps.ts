import assert from 'node:assert/strict';
import { Given, Then, When } from '@cucumber/cucumber';
import { generateObjectKey } from '#src/modules/file/domain/object-key.ts';
import type { Resolution } from '#src/modules/package/domain/package.types.ts';
import type { PackageDetailResponseDto } from '#src/modules/package/dtos/package.response.dto.ts';
import { DAY_MS } from '#src/shared/utils/consts.ts';
import { signIn } from '../helpers/auth.ts';
import { publishFixture } from '../helpers/package.ts';
import { runJob, suite, waitFor } from '../helpers/server.ts';
import { uploadSubmission } from '../helpers/submission.ts';

type WithdrawalWorld = {
  moderator: string;
  owner: Awaited<ReturnType<typeof signIn>>;
  latest: { bundleUrl: string; lockfileUrl: string };
  latestId: string;
  previous: Awaited<ReturnType<typeof publishFixture>>;
  originals: Map<string, Buffer>;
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
  this.previous = await publishFixture(suite(), 'maps', '1.0.0');
  this.latestId = (await publishFixture(suite(), 'maps', '1.1.0')).id;
  this.latest = (
    await suite().app.inject('/api/v1/packages/maps')
  ).json<PackageDetailResponseDto>().latest;
  await checkDownload(this.latest.bundleUrl, 200);
  await checkDownload(this.latest.lockfileUrl, 200);
});

When(
  'the publication job for the withdrawn release runs again',
  async function (this: WithdrawalWorld) {
    await runJob('publish-version', { versionId: this.latestId });
  },
);

When('the public files for the remaining release are lost', async function (this: WithdrawalWorld) {
  const { fileService } = suite().app.diContainer.cradle;
  this.originals = new Map();
  for (const hash of [this.previous.bundleHash, this.previous.lockfileHash]) {
    assert.ok(hash);
    const key = generateObjectKey(hash);
    const url = fileService.getPublicUrl(key);
    const response = await fetch(url);
    assert.equal(response.status, 200);
    this.originals.set(url, Buffer.from(await response.arrayBuffer()));
    await fileService.deletePublic(key);
    await checkDownload(url, 404);
  }
});

When('storage reconciliation runs', async () => {
  await runJob('file-reconciler', {});
});

Then(
  'the original ZIP and lockfile return at the same URLs',
  async function (this: WithdrawalWorld) {
    for (const [url, original] of this.originals) {
      await waitFor(async () => (await fetch(url, { method: 'HEAD' })).status === 200);
      assert.ok(original.equals(Buffer.from(await (await fetch(url)).arrayBuffer())));
    }
  },
);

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
