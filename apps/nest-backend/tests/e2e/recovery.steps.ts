import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { Given, Then, When } from '@cucumber/cucumber';
import { signIn } from '../helpers/auth.ts';
import { suite } from '../helpers/server.ts';

type Recovery = {
  author: Awaited<ReturnType<typeof signIn>>;
  registered: string;
  unknown: string;
  token: string;
  password: string;
};

async function requestReset(email: string) {
  const response = await suite().app.inject({
    method: 'POST',
    url: '/api/auth/request-password-reset',
    payload: { email, redirectTo: '/reset-password' },
  });
  assert.equal(response.statusCode, 200);
  return response.body;
}

async function resetPassword(token: string, newPassword: string) {
  return suite().app.inject({
    method: 'POST',
    url: '/api/auth/reset-password',
    payload: { token, newPassword },
  });
}

Given('an author has requested a password reset', async function (this: Recovery) {
  const { app, db } = suite();
  this.author = await signIn(app, db);
  this.registered = await requestReset(this.author.email);
});

When(
  'the author follows the emailed link and chooses a new password',
  async function (this: Recovery) {
    const { app, external } = suite();
    const html = external.mail.find((message) => message.to === this.author.email)?.html;
    assert.ok(typeof html === 'string');
    const link = html.match(/href="([^"]+\/reset-password\/[^"]+)"/)?.[1];
    assert.ok(link);
    const url = new URL(link);
    const callback = await app.inject(url.pathname + url.search);
    const location = callback.headers.location;
    assert.ok(typeof location === 'string');
    const token = new URL(location).searchParams.get('token');
    assert.ok(token);
    this.token = token;
    this.password = randomUUID() + 'A1!';
    assert.equal((await resetPassword(token, this.password)).statusCode, 200);
  },
);

Then('the same token cannot change the password again', async function (this: Recovery) {
  const retry = await resetPassword(this.token, randomUUID() + 'A1!');
  assert.equal(retry.statusCode, 400);
});

Then('only the new password signs the author in', async function (this: Recovery) {
  const login = async (password: string) =>
    suite().app.inject({
      method: 'POST',
      url: '/api/auth/sign-in/email',
      payload: { email: this.author.email, password },
    });
  assert.equal((await login(this.author.password)).statusCode, 401);
  const valid = await login(this.password);
  assert.equal(valid.statusCode, 200);
  assert.ok(valid.cookies.length > 0);
});

When('someone requests a reset for an unregistered email address', async function (this: Recovery) {
  this.unknown = await requestReset(randomUUID() + '@example.test');
});

Then("the response matches the registered author's response", function (this: Recovery) {
  assert.ok(this.registered === this.unknown);
});

Then('only the registered author receives a reset email', function (this: Recovery) {
  assert.deepEqual(
    suite().external.mail.map((message) => message.to),
    [this.author.email],
  );
});
