import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import type { Resolution } from '#src/modules/package/domain/package.types.ts';
import type { PackageDetailResponseDto } from '#src/modules/package/dtos/package.response.dto.ts';
import { Given, Then, When } from '@cucumber/cucumber';
import rules from '#src/config/rules.ts';
import { seedVersion } from '../helpers/database.ts';
import { publishFixture } from '../helpers/package.ts';
import { suite } from '../helpers/server.ts';

const name = 'csv-tools';

type ResolutionWorld = {
  results: Array<Resolution>;
  hash: string;
};

async function resolve(specs: Array<{ name: string; version?: string }>) {
  return suite().app.inject({ method: 'POST', url: '/api/v1/resolve', payload: { specs } });
}

Given(
  'CSV Tools has two published releases and a pending update',
  async function (this: ResolutionWorld) {
    this.hash = (await publishFixture(suite(), name, '1.0.0')).bundleHash;
    await publishFixture(suite(), name, '1.1.0');
    await seedVersion(suite().db, name, {
      version: '1.2.0',
      bundleHash: 'd'.repeat(64),
      publishedAt: null,
    });
  },
);

When(
  'NetLogo requests the latest release, an unknown package, two pins and a pending version',
  async function (this: ResolutionWorld) {
    const response = await resolve([
      { name },
      { name: 'unknown-package' },
      { name, version: '1.0' },
      { name, version: '1.2.0' },
      { name, version: '1.0.0' },
    ]);
    assert.equal(response.statusCode, 200);
    this.results = response.json<ResolutionWorld>().results;
  },
);

Then(
  'resolution preserves each request and identifies only installable releases',
  function (this: ResolutionWorld) {
    assert.deepEqual(
      this.results.map(({ name: requestedName, version, status, resolved }) => [
        requestedName,
        version,
        status,
        resolved?.version,
      ]),
      [
        [name, null, 'published', '1.1.0'],
        ['unknown-package', null, 'unknown', undefined],
        [name, '1.0', 'published', '1.0.0'],
        [name, '1.2.0', 'unpublished', undefined],
        [name, '1.0.0', 'published', '1.0.0'],
      ],
    );
    assert.deepEqual(this.results[2]?.resolved, this.results[4]?.resolved);
  },
);

Then(
  'the shorthand pin downloads the original ZIP and lockfile',
  async function (this: ResolutionWorld) {
    const pin = this.results[2]?.resolved;
    assert.ok(pin);
    const bundle = await fetch(pin.bundleUrl);
    assert.equal(bundle.status, 200);
    assert.equal(
      createHash('sha256')
        .update(new Uint8Array(await bundle.arrayBuffer()))
        .digest('hex'),
      this.hash,
    );
    const lock = await fetch(pin.lockfileUrl);
    assert.equal(lock.status, 200);
    assert.deepEqual(await lock.json(), { name, version: '1.0.0' });
  },
);

Then("search and detail show both published releases without the author's email", async () => {
  const { app } = suite();
  const list = await app.inject('/api/v1/packages?keyword=CSV');
  const detail = await app.inject('/api/v1/packages/' + name);
  assert.deepEqual(list.json().data[0].versions, ['1.1.0', '1.0.0']);
  assert.equal(detail.json<PackageDetailResponseDto>().latest.version, '1.1.0');
  assert.deepEqual(
    detail.json<PackageDetailResponseDto>().versions.map((v: { version: string }) => v.version),
    ['1.1.0', '1.0.0'],
  );
  for (const response of [list, detail]) assert.doesNotMatch(response.body, /@example\.test/);
});

Then('the pending update has no public version page', async () => {
  const pending = await suite().app.inject('/api/v1/packages/' + name + '/versions/1.2.0');
  assert.equal(pending.statusCode, 404);
});

Then('NetLogo can resolve the maximum number of specs but no more', async () => {
  const specs = Array.from({ length: rules.limits.resolve.maxSpecs }, () => ({ name }));
  const response = await resolve(specs);
  assert.equal(response.statusCode, 200);
  assert.equal(response.json<ResolutionWorld>().results.length, specs.length);
  assert.equal((await resolve([...specs, { name }])).statusCode, 400);
});
