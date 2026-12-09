import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { makeTurnstile } from '#src/lib/turnstile.ts';

const verifyUrl = 'http://siteverify.test';
const fetchMock = vi.fn<typeof fetch>();

function sentForm(): URLSearchParams {
  return new URLSearchParams(String(fetchMock.mock.calls[0]?.[1]?.body));
}

// Mirrors Cloudflare's siteverify: a known token passes once, then answers timeout-or-duplicate.
function fakeSiteverify(validTokens: Array<string>) {
  const unused = new Set(validTokens);
  fetchMock.mockImplementation(async (_url, init) => {
    const token = new URLSearchParams(String(init?.body)).get('response') ?? '';
    const success = unused.delete(token);
    return new Response(
      JSON.stringify(success ? { success } : { success, 'error-codes': ['timeout-or-duplicate'] }),
    );
  });
}

const turnstile = makeTurnstile({ secretKey: 'secret', verifyUrl });

describe('makeTurnstile', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('is true for a token Cloudflare accepts', async () => {
    fakeSiteverify(['good']);

    await expect(turnstile.verify('good', '203.0.113.7')).resolves.toBe(true);
  });

  it('is false for a token Cloudflare rejects', async () => {
    fakeSiteverify([]);

    await expect(turnstile.verify('forged', '203.0.113.7')).resolves.toBe(false);
  });

  it('is false the second time the same token is verified', async () => {
    fakeSiteverify(['good']);

    await turnstile.verify('good', '203.0.113.7');

    await expect(turnstile.verify('good', '203.0.113.7')).resolves.toBe(false);
  });

  it('throws on a network error', async () => {
    fetchMock.mockRejectedValue(new TypeError('fetch failed'));

    await expect(turnstile.verify('good', '203.0.113.7')).rejects.toThrow('fetch failed');
  });

  it('throws when siteverify answers a non 2xx status', async () => {
    fetchMock.mockResolvedValue(new Response('', { status: 502 }));

    await expect(turnstile.verify('good', '203.0.113.7')).rejects.toThrow('turnstile siteverify 502');
  });

  it('posts the secret, the token and the client ip to the configured URL', async () => {
    fakeSiteverify(['good']);

    await turnstile.verify('good', '203.0.113.7');

    expect(fetchMock.mock.calls[0]?.[0]).toBe(verifyUrl);
    expect(Object.fromEntries(sentForm())).toEqual({
      secret: 'secret',
      response: 'good',
      remoteip: '203.0.113.7',
    });
  });

  it('omits remoteip when the client ip is unknown', async () => {
    fakeSiteverify(['good']);

    await turnstile.verify('good', undefined);

    expect(sentForm().has('remoteip')).toBe(false);
  });
});
