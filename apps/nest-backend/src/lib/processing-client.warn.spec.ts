import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { makeProcessingClient } from '#src/lib/processing-client.ts';

// Issac's processing service contract. A failure means the request or response shape changed on one side.
const input = { submissionId: 'submission-1', bundleKey: 'objects/ab/abc' };
const fetchMock = vi.fn<typeof fetch>();

function processInput() {
  return makeProcessingClient({ serviceUrl: 'http://processing.test' }).process(
    input,
    new AbortController().signal,
  );
}

describe('processing service contract', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('posts the submission id and bundle key as JSON to /process, keyed by the submission id', async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ lockfile: '{}', result: {} })));

    await processInput();

    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe('http://processing.test/process');
    expect(init?.method).toBe('POST');
    expect(init?.headers).toEqual({
      'content-type': 'application/json',
      'idempotency-key': 'submission-1',
    });
    expect(JSON.parse(String(init?.body))).toEqual(input);
  });

  it('accepts { lockfile, result } as a 2xx body', async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ lockfile: '{"a":1}', result: { nested: { list: [1, 'two', null] } } })),
    );

    await expect(processInput()).resolves.toMatchObject({ ok: true, lockfile: '{"a":1}' });
  });

  it('reads 422 { result } as the rejection', async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ result: { reason: 'invalid' } }), { status: 422 }));

    await expect(processInput()).resolves.toEqual({ ok: false, result: { reason: 'invalid' } });
  });
});
