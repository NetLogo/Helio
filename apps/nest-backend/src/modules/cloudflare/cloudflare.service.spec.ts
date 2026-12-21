import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeCloudflareService } from './cloudflare.service.ts';

const service = makeCloudflareService({ accountId: 'account', apiToken: 'test', bucket: 'public' });
const from = new Date('2026-12-20T00:00:00Z');
const to = new Date('2026-12-21T00:00:00Z');
const fetchMock = vi.fn<typeof fetch>();
const source = {
  bucket: 'public',
  interface: 'Public',
  action: 'GetObject',
  requestMetadata: { ip: '192.0.2.1' },
  resource: { key: 'objects/sha256/' + 'a'.repeat(64), size: 458 },
  response: { bytes: 458, status: 200 },
};
const $metadata = { id: 'example', timestampNs: '1797800000000000000' };
const fullPage = Array.from({ length: 2000 }, (_, i) => ({
  source,
  $metadata: { ...$metadata, id: String(i) },
}));

function respond(events: unknown[]) {
  fetchMock.mockResolvedValueOnce(Response.json({ success: true, result: { events: { events } } }));
}

async function collectPages() {
  const pages = [];
  for await (const page of service.getAccessLogs(from, to)) pages.push(page);
  return pages;
}

describe('Cloudflare telemetry', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('requests public R2 reads and follows the last event ID until a short page', async () => {
    respond(fullPage);
    respond([{ source: JSON.stringify(source), $metadata }]);
    const pages = await collectPages();
    expect(pages.map((page) => page.length)).toEqual([2000, 1]);
    expect(pages[1]).toEqual([{ ...source, $metadata }]);
    const [url, options] = fetchMock.mock.calls[0]!;
    expect(url).toBe(
      'https://api.cloudflare.com/client/v4/accounts/account/workers/observability/telemetry/query',
    );
    expect(options).toMatchObject({
      method: 'POST',
      headers: { Authorization: 'Bearer test' },
      signal: expect.any(AbortSignal),
    });
    expect(JSON.parse(String(options?.body))).toMatchObject({
      view: 'events',
      limit: 2000,
      timeframe: { from: from.getTime(), to: to.getTime() },
      parameters: {
        datasets: ['r2'],
        filters: expect.arrayContaining([
          expect.objectContaining({ key: 'bucket', value: 'public' }),
          expect.objectContaining({ key: 'action', value: 'GetObject' }),
          expect.objectContaining({ key: 'interface', value: 'Public' }),
        ]),
      },
    });
    expect(JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body))).toMatchObject({
      offset: '1999',
      offsetDirection: 'next',
    });
  });

  it('accepts a flat R2 access log without a visitor IP', async () => {
    const event = { ...source, requestMetadata: {}, $metadata };
    respond([event]);
    await expect(collectPages()).resolves.toEqual([[event]]);
  });

  it('uses the event timestamp in milliseconds when nanoseconds are unavailable', async () => {
    respond([{ source, timestamp: 1797800000000, $metadata: { id: 'example' } }]);
    await expect(collectPages()).resolves.toEqual([[{ ...source, $metadata }]]);
  });

  it('keeps unrelated buckets and internal requests out of download counts', async () => {
    respond([
      { ...source, bucket: 'private', $metadata },
      { ...source, interface: 'S3', $metadata },
      { ...source, action: 'HeadObject', $metadata },
    ]);
    await expect(collectPages()).resolves.toEqual([[]]);
  });

  it('yields no pages when there are no matching events', async () => {
    respond([]);
    await expect(collectPages()).resolves.toEqual([]);
  });

  it('fails on repeated cursors', async () => {
    respond(fullPage);
    respond(fullPage);
    await expect(collectPages()).rejects.toThrow('Repeated Cloudflare telemetry cursor');
  });

  it('fails if a later page is rate limited', async () => {
    respond(fullPage);
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 429 }));
    await expect(collectPages()).rejects.toThrow('HTTP 429');
  });

  it('rejects malformed logs', async () => {
    respond([{ source: { ...source, resource: {} }, $metadata }]);
    await expect(collectPages()).rejects.toThrow('Invalid R2 access log');
  });

  it('does not include a malformed response body in errors', async () => {
    fetchMock.mockResolvedValueOnce(new Response('192.0.2.1'));
    await expect(collectPages()).rejects.toThrow(/^Invalid Cloudflare telemetry response$/);
  });

  it('rejects unsuccessful query envelopes', async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ success: false }));
    await expect(collectPages()).rejects.toThrow('Invalid Cloudflare telemetry response');
  });
});
