import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { makeProcessingClient } from '#src/lib/processing-client.ts';

const input = { name: 'gis', version: '1.0.0', package: Buffer.from([80, 75, 0, 255]) };
const fetchMock = vi.fn<typeof fetch>();

function respondWith(status: number, body: unknown) {
  fetchMock.mockResolvedValue(new Response(JSON.stringify(body), { status }));
}

function processInput(signal = new AbortController().signal) {
  return makeProcessingClient({ serviceUrl: 'http://processing.test' }).process(input, signal);
}

describe('makeProcessingClient', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('turns a 200 body into an accepted outcome with the lockfile text', async () => {
    respondWith(200, { lockfile: '{"name":"gis"}' });

    await expect(processInput()).resolves.toEqual({
      ok: true,
      lockfile: '{"name":"gis"}',
    });
  });

  it('turns a 422 body into a rejection', async () => {
    respondWith(422, { result: 'missing extension' });

    await expect(processInput()).resolves.toEqual({
      ok: false,
      result: 'missing extension',
    });
  });

  it('reports an invalid multipart request separately from a package rejection', async () => {
    respondWith(400, { result: 'missing field' });

    await expect(processInput()).rejects.toThrow('processing service 400: invalid multipart form');
  });

  it('throws on a malformed rejection', async () => {
    respondWith(422, { result: {} });

    await expect(processInput()).rejects.toThrow();
  });

  it.each([202, 401, 404, 429, 500, 503])('throws on %i so the job retries', async (status) => {
    respondWith(status, { result: 'error' });

    await expect(processInput()).rejects.toThrow(`processing service ${status}`);
  });

  it('throws when the signal is aborted', async () => {
    fetchMock.mockImplementation(async (_url, init) => {
      init?.signal?.throwIfAborted();
      return new Response('{}');
    });
    const controller = new AbortController();
    controller.abort();

    await expect(processInput(controller.signal)).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('throws when a 200 body fails the schema', async () => {
    respondWith(200, { lockfile: '' });

    await expect(processInput()).rejects.toThrow();
  });

  it('drops a lockfileHash field from the body', async () => {
    respondWith(200, { lockfile: '{}', lockfileHash: 'sha256-of-someone-else' });

    await expect(processInput()).resolves.toEqual({ ok: true, lockfile: '{}' });
  });

  it('passes the signal to fetch', async () => {
    respondWith(200, { lockfile: '{}' });
    const { signal } = new AbortController();

    await processInput(signal);

    expect(fetchMock.mock.calls[0]?.[1]?.signal).toBe(signal);
  });
});
