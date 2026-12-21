import assert from 'node:assert/strict';
import { Given, When, Then } from '@cucumber/cucumber';
import { signIn } from '../helpers/auth.ts';
import { suite } from '../helpers/server.ts';
import { BUNDLE, decide, submit, uploadSubmission, waitForStatus } from '../helpers/submission.ts';

interface Upload {
  author: Awaited<ReturnType<typeof signIn>>;
  response: Awaited<ReturnType<typeof uploadSubmission>>;
  id: string;
}

Given('a verified package uploader', async function (this: Upload) {
  const { app, db } = suite();
  this.author = await signIn(app, db);
});

const invalidUploads = {
  'a missing Turnstile token': { token: '' },
  'an invalid Turnstile token': { token: 'invalid' },
  'text presented as a ZIP archive': { bundle: Buffer.from('not an archive') },
  'a ZIP larger than 10 MiB': { bundle: Buffer.concat([BUNDLE, Buffer.alloc(10 * 1024 * 1024)]) },
};

When(
  'the author uploads with {}',
  async function (this: Upload, problem: keyof typeof invalidUploads) {
    this.response = await uploadSubmission(
      suite().app,
      this.author.cookie,
      'invalid-upload',
      invalidUploads[problem],
    );
  },
);

Then(
  'the upload returns {int} and leaves no submission',
  async function (this: Upload, status: number) {
    assert.equal(this.response.statusCode, status);
    const list = await suite().app.inject({
      url: '/api/v1/submissions',
      headers: { cookie: this.author.cookie },
    });
    assert.equal(list.json().count, 0);
  },
);

When(
  'the uploader includes forged authorship, approval and verification fields',
  async function (this: Upload) {
    const { app, db } = suite();
    const moderator = await signIn(app, db, 'moderator');
    this.response = await uploadSubmission(app, this.author.cookie, 'extra-fields', {
      metadata: {
        authorId: moderator.id,
        status: 'approved',
        decidedById: moderator.id,
        processingResult: 'forged',
        scanResult: 'forged',
      },
    });
  },
);

When('the scanner rejects an uploaded bundle', async function (this: Upload) {
  const { app, external } = suite();
  external.scan = async () => ({ infected: true, signature: 'Test-Signature' });
  this.id = await submit(app, this.author.cookie, 'scanner-check');
  const result = await waitForStatus(app, this.author.cookie, this.id, 'failed');
  assert.equal(result.lockfileUrl, null);
});

When('the malware scanner disconnects without a verdict', async function (this: Upload) {
  const { app, external } = suite();
  external.scan = async () => null;
  this.id = await submit(app, this.author.cookie, 'scanner-check');
  await waitForStatus(app, this.author.cookie, this.id, 'error');
});

Then('a moderator cannot publish the unverified package', async function (this: Upload) {
  const { app, db } = suite();
  const moderator = await signIn(app, db, 'moderator');
  assert.equal((await decide(app, moderator.cookie, this.id, 'approve')).statusCode, 409);
  assert.equal((await app.inject('/api/v1/packages/scanner-check')).statusCode, 404);
});
