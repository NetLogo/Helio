import assert from 'node:assert/strict';
import { Given, Then, When } from '@cucumber/cucumber';
import { signIn } from '../helpers/auth.ts';
import { suite } from '../helpers/server.ts';
import { uploadSubmission } from '../helpers/submission.ts';

type Account = Awaited<ReturnType<typeof signIn>>;
type Access = { owner: Account; url: string; reviewer: Account };
const profile = '/api/v1/users/whoami';
const submissions = '/api/v1/submissions';

Then('private account routes require sign-in', async () => {
  for (const url of [profile, submissions, '/api/v1/me/publishable/csv-tools']) {
    assert.equal((await suite().app.inject(url)).statusCode, 401);
  }
});

Then('the API restricts credentialed cross-origin access', async () => {
  const { app } = suite();
  const response = await app.inject({
    url: '/api/v1/packages',
    headers: { origin: 'https://outside.invalid' },
  });
  assert.equal(response.headers['access-control-allow-origin'], undefined);
  const allowed = await app.inject({
    url: '/api/v1/packages',
    headers: { origin: 'http://localhost:3005' },
  });
  assert.equal(allowed.headers['access-control-allow-origin'], 'http://localhost:3005');
  assert.equal(allowed.headers['x-content-type-options'], 'nosniff');
  assert.match(String(allowed.headers['content-security-policy']), /default-src 'none'/);
});

Given('an authenticated package author', async function (this: Access) {
  const { app, db } = suite();
  this.owner = await signIn(app, db);
  const response = await app.inject({ url: profile, headers: { cookie: this.owner.cookie } });
  assert.equal(response.statusCode, 200);
});

When(
  /^the author session is (expired|malformed|signed out)$/,
  async function (this: Access, state: string) {
    const { app, db } = suite();
    const { id, cookie } = this.owner;
    if (state === 'expired') {
      await db.session.updateMany({ where: { userId: id }, data: { expiresAt: new Date(0) } });
    } else if (state === 'malformed') {
      this.owner.cookie = cookie.replace(/=[^;]+/g, '=invalid');
    } else {
      const response = await app.inject({
        method: 'POST',
        url: '/api/auth/sign-out',
        headers: { cookie },
      });
      assert.equal(response.statusCode, 200);
    }
  },
);

Then("the cookie cannot read the author's profile", async function (this: Access) {
  assert.equal(
    (await suite().app.inject({ url: profile, headers: { cookie: this.owner.cookie } })).statusCode,
    401,
  );
});

When(
  /^the author's account becomes (banned|unverified)$/,
  async function (this: Access, state: string) {
    await suite().db.user.update({
      where: { id: this.owner.id },
      data: state === 'banned' ? { banned: true } : { emailVerified: false },
    });
  },
);

Then(
  'a new upload is refused with {int} without creating a submission',
  async function (this: Access, status: number) {
    const { app, db } = suite();
    const response = await uploadSubmission(app, this.owner.cookie, 'restricted-author');
    assert.equal(response.statusCode, status);
    assert.equal(await db.submission.count({ where: { authorId: this.owner.id } }), 0);
  },
);

async function createSubmission(authorId: string) {
  return suite().db.submission.create({
    data: {
      authorId,
      name: 'csv-tools',
      status: 'in_review',
      version: '1.0.0',
      displayName: 'CSV Tools',
      contributors: '',
      license: 'MIT',
      shortDescription: 'CSV',
      longDescription: 'Test CSV tools',
      bundleHash: 'a'.repeat(64),
      lockfileHash: 'b'.repeat(64),
      processingResult: 'private-verifier-diagnostic',
      scanResult: 'private-scanner-diagnostic',
    },
  });
}

Given('an author with a private submission awaiting review', async function (this: Access) {
  const { app, db } = suite();
  this.owner = await signIn(app, db);
  this.url = submissions + '/' + (await createSubmission(this.owner.id)).id;
});

Then(
  'the author can see download links without internal diagnostics or shared caching',
  async function (this: Access) {
    const headers = { cookie: this.owner.cookie };
    const detail = await suite().app.inject({ url: this.url, headers });
    assert.equal(detail.statusCode, 200);
    const { bundleUrl, lockfileUrl } = detail.json<{ bundleUrl: string; lockfileUrl: string }>();
    assert.ok(bundleUrl && lockfileUrl);
    const list = await suite().app.inject({ url: submissions, headers });
    assert.equal(list.statusCode, 200);
    for (const response of [detail, list]) {
      assert.ok(
        !/private-(verifier|scanner)-diagnostic/.test(response.body),
        'Private diagnostic in author response',
      );
      assert.match(String(response.headers['cache-control']), /no-store/);
    }
  },
);

Then(
  'another author cannot see the submission even when filtering by owner',
  async function (this: Access) {
    const { app, db } = suite();
    const { cookie } = await signIn(app, db);
    const hidden = await app.inject({ url: this.url, headers: { cookie } });
    assert.equal(hidden.statusCode, 404);
    assert.ok(!/bundleUrl|lockfileUrl/.test(hidden.body));
    const list = await app.inject({
      url: submissions,
      headers: { cookie },
      query: { authorId: this.owner.id },
    });
    assert.equal(list.statusCode, 200);
    const { count, data } = list.json<{ count: number; data: Array<unknown> }>();
    assert.equal(count, 0);
    assert.deepEqual(data, []);
  },
);

When('other users and reviewers try to cancel it', async function (this: Access) {
  const { app, db } = suite();
  for (const role of ['user', 'moderator', 'admin'] as const) {
    const { cookie } = await signIn(app, db, role);
    const denied = await app.inject({
      url: this.url + '/cancel',
      method: 'POST',
      headers: { cookie },
    });
    assert.equal(denied.statusCode, 409);
  }
});

Then("only the owner's cancellation succeeds", async function (this: Access) {
  const result = await suite().app.inject({
    url: this.url + '/cancel',
    method: 'POST',
    headers: { cookie: this.owner.cookie },
  });
  assert.equal(result.statusCode, 200);
  assert.equal(result.json<{ status: string }>().status, 'canceled');
});

When('guests and the author attempt moderation', async function (this: Access) {
  for (const url of [
    this.url + '/approve',
    this.url + '/reject',
    '/api/v1/packages/csv-tools/versions/1.0.0/unpublish',
  ]) {
    for (const [headers, status] of [
      [{}, 401],
      [{ cookie: this.owner.cookie }, 403],
    ] as const) {
      const response = await suite().app.inject({
        url,
        method: 'POST',
        headers,
        payload: { note: 'Test' },
      });
      assert.equal(response.statusCode, status);
    }
  }
});

Then(
  'the submission is still awaiting review and no notification was sent',
  async function (this: Access) {
    const { app, external } = suite();
    const response = await app.inject({ url: this.url, headers: { cookie: this.owner.cookie } });
    assert.equal(response.json<{ status: string }>().status, 'in_review');
    assert.equal(external.mail.length, 0);
  },
);

When(
  /^a (moderator|admin) who can read it is demoted$/,
  async function (this: Access, role: 'moderator' | 'admin') {
    const { app, db } = suite();
    this.reviewer = await signIn(app, db, role);
    const response = await app.inject({ url: this.url, headers: { cookie: this.reviewer.cookie } });
    assert.equal(response.json<{ canDecide: boolean }>().canDecide, true);
    await db.user.update({ where: { id: this.reviewer.id }, data: { systemRole: 'user' } });
  },
);

Then('the former reviewer can no longer read or reject it', async function (this: Access) {
  const { app } = suite();
  const headers = { cookie: this.reviewer.cookie };
  assert.equal((await app.inject({ url: this.url, headers })).statusCode, 404);
  const decision = await app.inject({
    url: this.url + '/reject',
    method: 'POST',
    headers,
    payload: { note: 'Denied' },
  });
  assert.equal(decision.statusCode, 403);
});

const remoteAddress = '192.0.2.12';
When('a public client reaches the request limit', async () => {
  for (let i = 0; i < 1300; i++) {
    const response = await suite().app.inject({ url: profile, remoteAddress });
    if (response.statusCode === 429) return;
    assert.equal(response.statusCode, 401);
  }
  assert.fail('No rate limit applied');
});

Then("untrusted proxy headers cannot reset that client's allowance", async () => {
  const { app } = suite();
  const headers = { 'cf-connecting-ip': '192.0.2.15', 'x-forwarded-for': '192.0.2.15' };
  assert.equal((await app.inject({ url: profile, remoteAddress, headers })).statusCode, 429);
  assert.equal((await app.inject({ url: profile, remoteAddress: '192.0.2.13' })).statusCode, 401);
});
