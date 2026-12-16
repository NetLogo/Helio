import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { makeProcessingClient } from '#src/lib/processing-client.ts';

const input = { name: 'gis', version: '1.0.0', package: Buffer.from([80, 75, 0, 255]) };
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

  it('posts the name, version and binary ZIP as multipart data to /verify', async () => {
    fetchMock.mockResolvedValue(Response.json({ lockfile: '{}' }));

    await processInput();

    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe('http://processing.test/verify');
    const request = new Request(String(url), init);
    expect(request.method).toBe('POST');
    expect(request.headers.get('content-type')).toContain('multipart/form-data; boundary=');
    const form = await request.formData();
    expect(form.get('name')).toBe(input.name);
    expect(form.get('version')).toBe(input.version);
    const archive = form.get('package');
    if (!(archive instanceof File)) throw new Error('Expected a package file');
    expect(archive.type).toBe('application/zip');
    expect(Buffer.from(await archive.arrayBuffer())).toEqual(input.package);
  });

  it('accepts a lockfile without a result on 200', async () => {
    fetchMock.mockResolvedValue(Response.json({ lockfile: '{"a":1}' }));

    await expect(processInput()).resolves.toEqual({ ok: true, lockfile: '{"a":1}' });
  });

  it('reads the rejection message on 422', async () => {
    fetchMock.mockResolvedValue(Response.json({ result: 'invalid' }, { status: 422 }));

    await expect(processInput()).resolves.toEqual({ ok: false, result: 'invalid' });
  });
});
