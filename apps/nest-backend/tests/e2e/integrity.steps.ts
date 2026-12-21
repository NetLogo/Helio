import { generateObjectKey } from '#src/modules/file/domain/object-key.ts';
import assert from 'node:assert/strict';
import { Given, When, Then } from '@cucumber/cucumber';
import { signIn } from '../helpers/auth.ts';
import { suite, waitFor, runJob } from '../helpers/server.ts';
import {
  BUNDLE,
  decide,
  readSubmission,
  submit,
  uploadSubmission,
  waitForStatus,
} from '../helpers/submission.ts';
import type { PackageDetailResponseDto } from '#src/modules/package/dtos/package.response.dto.ts';

interface Review {
  author: Awaited<ReturnType<typeof signIn>>;
  moderator: string;
  id: string;
  replacement: string;
  decisions: Array<number>;
}

const name = 'review-tools';
const guidance = 'Place package.yaml at the root of your ZIP.';
const diagnostic = 'Internal failure at /private/diagnostics';
const lockfile = JSON.stringify({ dependencies: [] });

Given('a package submitter and a reviewing moderator', async function (this: Review) {
  const { app, db } = suite();
  this.author = await signIn(app, db);
  this.moderator = (await signIn(app, db, 'moderator')).cookie;
});

When('the verifier rejects the submission with author guidance', async function (this: Review) {
  const { app, external } = suite();
  external.verify = async () => Response.json({ result: guidance }, { status: 422 });
  this.id = await submit(app, this.author.cookie, name);
});

Then('the submitter sees the verifier guidance', async function (this: Review) {
  const detail = await waitForStatus(suite().app, this.author.cookie, this.id, 'failed');
  assert.equal(detail.note, guidance);
});

Then('the submission cannot be approved or discovered', async function (this: Review) {
  const { app } = suite();
  assert.equal((await decide(app, this.moderator, this.id, 'approve')).statusCode, 409);
  assert.equal((await app.inject('/api/v1/packages/' + name)).statusCode, 404);
});

When('package verification ends in {}', async function (this: Review, failure: string) {
  const { app, external } = suite();
  external.verify = async () => {
    if (failure === 'a timeout') throw new DOMException(diagnostic, 'TimeoutError');
    return Response.json({ result: diagnostic }, { status: 500 });
  };
  this.id = await submit(app, this.author.cookie, name);
});

Then('the author sees an error without internal diagnostics', async function (this: Review) {
  const detail = await waitForStatus(suite().app, this.author.cookie, this.id, 'error');
  assert.equal(detail.lockfileUrl, null);
  assert.equal(JSON.stringify(detail).includes(diagnostic), false);
});

When('the author withdraws during verification and resubmits', async function (this: Review) {
  const { app, external } = suite();
  let released = false;
  let started = false;
  external.verify = async () => {
    started = true;
    await waitFor(async () => released);
    return Response.json({ lockfile });
  };
  this.id = await submit(app, this.author.cookie, name);
  try {
    await waitFor(async () => started);
    assert.equal((await decide(app, this.author.cookie, this.id, 'cancel')).statusCode, 200);
  } finally {
    released = true;
  }
  external.verify = async () => Response.json({ lockfile });
  this.replacement = await submit(app, this.author.cookie, name);
});

Then('only the replacement is eligible for moderation', async function (this: Review) {
  const { app } = suite();
  const replacement = await waitForStatus(app, this.moderator, this.replacement, 'in_review');
  assert.equal(replacement.canDecide, true);
  const initial = await readSubmission(app, this.moderator, this.id);
  assert.equal(initial.status, 'canceled');
  assert.equal(initial.canDecide, false);
  assert.equal((await decide(app, this.moderator, this.id, 'approve')).statusCode, 409);
});

Given('an unpublished submission ready for review', async function (this: Review) {
  const { app, external } = suite();
  external.verify = async () => Response.json({ lockfile });
  this.id = await submit(app, this.author.cookie, name);
  await waitForStatus(app, this.author.cookie, this.id, 'in_review');
  assert.equal((await app.inject('/api/v1/packages/' + name)).statusCode, 404);
});

Then('the author can download the ZIP with a temporary link', async function (this: Review) {
  const detail = await readSubmission(suite().app, this.author.cookie, this.id);
  assert.ok(detail.bundleUrl);
  const link = new URL(detail.bundleUrl);
  const lifetime = Number(link.searchParams.get('X-Amz-Expires'));
  assert.ok(lifetime > 0 && lifetime <= 3600);
  const response = await fetch(link);
  assert.equal(response.status, 200);
  assert.ok(BUNDLE.equals(Buffer.from(await response.arrayBuffer())));
  link.search = '';
  assert.ok([401, 403, 404].includes((await fetch(link)).status));
});

Then('the files are unavailable to anonymous visitors', async function (this: Review) {
  const { app } = suite();
  const { fileService } = app.diContainer.cradle;
  const detail = await readSubmission(app, this.moderator, this.id);
  for (const hash of [detail.bundleHash, detail.lockfileHash]) {
    assert.ok(hash);
    const url = fileService.getPublicUrl(generateObjectKey(hash));
    assert.equal((await fetch(url)).status, 404);
  }
});

When('the moderator rejects the submission', async function (this: Review) {
  assert.equal((await decide(suite().app, this.moderator, this.id, 'reject')).statusCode, 200);
});

When(
  'the moderator rejects it and the author corrects the description',
  async function (this: Review) {
    const { app } = suite();
    assert.equal((await decide(app, this.moderator, this.id, 'reject')).statusCode, 200);
    this.replacement = await submit(app, this.author.cookie, name, {
      metadata: { shortDescription: 'Corrected description' },
    });
  },
);

Then('the corrected submission is ready for a new decision', async function (this: Review) {
  const { app } = suite();
  const corrected = await waitForStatus(app, this.moderator, this.replacement, 'in_review');
  assert.equal(corrected.shortDescription, 'Corrected description');
  assert.equal(corrected.canDecide, true);
  assert.equal((await readSubmission(app, this.author.cookie, this.id)).status, 'rejected');
});

When('two moderators approve the same submission concurrently', async function (this: Review) {
  const { app, db } = suite();
  const second = await signIn(app, db, 'moderator');
  const responses = await Promise.all(
    [this.moderator, second.cookie].map(async (cookie) => decide(app, cookie, this.id, 'approve')),
  );
  this.decisions = responses.map((response) => response.statusCode);
});

Then(
  'exactly one decision succeeds and the author receives one approval email',
  async function (this: Review) {
    assert.deepEqual(
      this.decisions.sort((a, b) => a - b),
      [200, 409],
    );
    const approvals = () =>
      suite().external.mail.filter(
        (message) => message.to === this.author.email && message.subject?.includes('approved'),
      );
    await waitFor(async () => approvals().length > 0);
    assert.equal(approvals().length, 1);
  },
);

async function readRelease(version: string) {
  const { app } = suite();
  const url = '/api/v1/packages/' + name;
  await waitFor(async () => (await app.inject(url)).json().latest?.version === version);
  return (await app.inject(url)).json<PackageDetailResponseDto>();
}

Then('the public package contains the original ZIP and verified lockfile', async () => {
  const { latest } = await readRelease('1.0.0');
  const archive = await fetch(latest.bundleUrl);
  assert.equal(archive.status, 200);
  assert.ok(BUNDLE.equals(Buffer.from(await archive.arrayBuffer())));
  assert.equal(await (await fetch(latest.lockfileUrl)).text(), lockfile);
});

When('the moderator approves the release and then its update', async function (this: Review) {
  const { app } = suite();
  assert.equal((await decide(app, this.moderator, this.id, 'approve')).statusCode, 200);
  await readRelease('1.0.0');
  const next = await submit(app, this.author.cookie, name, { version: '1.1.0' });
  await waitForStatus(app, this.moderator, next, 'in_review');
  assert.equal((await decide(app, this.moderator, next, 'approve')).statusCode, 200);
});

Then('both releases are listed with the newer one first', async () => {
  const { versions } = await readRelease('1.1.0');
  assert.deepEqual(
    versions.map((v) => v.version),
    ['1.1.0', '1.0.0'],
  );
});

Then('the original version and ownership cannot be overwritten', async function (this: Review) {
  const { app, db } = suite();
  const other = await signIn(app, db);
  assert.equal((await uploadSubmission(app, this.author.cookie, name)).statusCode, 409);
  assert.equal(
    (await uploadSubmission(app, other.cookie, name, { version: '2.0.0' })).statusCode,
    409,
  );
  const pkg = await readRelease('1.1.0');
  assert.equal(pkg.author.id, this.author.id);
});

When(
  'a moderator approves while the verified lockfile is unavailable',
  async function (this: Review) {
    const { app } = suite();
    const { fileService } = app.diContainer.cradle;
    const { bundleHash, lockfileHash } = await readSubmission(app, this.moderator, this.id);
    assert.ok(lockfileHash);
    await fileService.delete(generateObjectKey(lockfileHash));
    assert.equal((await decide(app, this.moderator, this.id, 'approve')).statusCode, 200);
    await waitFor(async () => fileService.existsPublic(generateObjectKey(bundleHash)));
  },
);

Then('the package stays out of discovery and dependency resolution', async () => {
  const { app } = suite();
  assert.equal((await app.inject('/api/v1/packages/' + name)).statusCode, 404);
  const list = await app.inject('/api/v1/packages');
  assert.equal(list.json().count, 0);
  const resolved = await app.inject({
    method: 'POST',
    url: '/api/v1/resolve',
    payload: { specs: [{ name }] },
  });
  assert.equal(resolved.json().results[0].status, 'unpublished');
});

When('the lockfile is restored and publication retried', async function (this: Review) {
  await suite().app.diContainer.cradle.fileService.store(Buffer.from(lockfile), 'application/json');
  await retryPublication(this.id);
});

When('the original publication job is delivered again', async function (this: Review) {
  await readRelease('1.1.0');
  await retryPublication(this.id);
});

async function retryPublication(submissionId: string) {
  const { id: versionId } = await suite().db.packageVersion.findUniqueOrThrow({
    where: { submissionId },
  });
  await runJob('publish-version', { versionId });
}

interface Claim extends Review {
  rival: Review['author'];
  competingId: string;
}

Given(
  'another author has a competing submission under the same name',
  async function (this: Claim) {
    const { app, db } = suite();
    this.rival = await signIn(app, db);
    const { bundleHash, lockfileHash } = await readSubmission(app, this.moderator, this.id);
    const rival = await db.submission.create({
      data: {
        name,
        authorId: this.rival.id,
        version: '1.0.1',
        status: 'in_review',
        displayName: name,
        contributors: '',
        license: 'MIT',
        shortDescription: 'CSV',
        longDescription: 'CSV tools',
        bundleHash,
        lockfileHash,
      },
    });
    this.competingId = rival.id;
  },
);

When('both submissions are approved simultaneously', async function (this: Claim) {
  const { app } = suite();
  const attempts = await Promise.all(
    [this.id, this.competingId].map(async (id) => decide(app, this.moderator, id, 'approve')),
  );
  this.decisions = attempts.map((response) => response.statusCode);
});

Then(
  'exactly one author owns the name and only their version is published',
  async function (this: Claim) {
    assert.deepEqual(
      [...this.decisions].sort((a, b) => a - b),
      [200, 409],
    );
    const firstWon = this.decisions[0] === 200;
    const owner = firstWon ? this.author : this.rival;
    const other = firstWon ? this.rival : this.author;
    const version = firstWon ? '1.0.0' : '1.0.1';
    const release = await readRelease(version);
    assert.equal(release.author.id, owner.id);
    assert.deepEqual(
      release.versions.map((row) => row.version),
      [version],
    );
    assert.equal(
      (await uploadSubmission(suite().app, other.cookie, name, { version: '2.0.0' })).statusCode,
      409,
    );
  },
);
