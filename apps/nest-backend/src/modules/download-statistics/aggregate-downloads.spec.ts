import { describe, expect, it } from 'vitest';
import type { R2AccessLog } from '#src/modules/cloudflare/cloudflare.schemas.ts';
import { generateObjectKey } from '#src/modules/file/domain/object-key.ts';
import { DAY_MS } from '#src/shared/utils/consts.ts';
import { aggregateDownloads } from './aggregate-downloads.ts';

const date = new Date('2026-12-21T00:00:00Z');
const hash = 'a'.repeat(64);
const otherHash = 'b'.repeat(64);
const bundles = [{ packageId: 'a', bundleHash: hash }];

function makeEvent(ms: number, overrides: Partial<R2AccessLog> = {}): R2AccessLog {
  return {
    bucket: 'nlpm-public',
    interface: 'Public',
    action: 'GetObject',
    requestMetadata: { ip: '192.0.2.1' },
    resource: { key: generateObjectKey(hash), size: 100 },
    response: { status: 200, bytes: 100 },
    $metadata: { id: String(ms), timestampNs: String(date.getTime() + ms) + '000000' },
    ...overrides,
  };
}

async function* readPages(...pages: R2AccessLog[][]) {
  yield* pages;
}

describe('aggregateDownloads', () => {
  it('counts partial content starting at 80% and discards incomplete or unsuccessful requests', async () => {
    const pages = readPages([
      makeEvent(0, { response: { status: 206, bytes: 79 } }),
      makeEvent(60_000, { response: { status: 206, bytes: 80 } }),
      makeEvent(120_000, { response: { status: 304, bytes: 100 } }),
      makeEvent(180_000, { resource: { key: generateObjectKey(hash), size: 0 } }),
      makeEvent(240_000, { requestMetadata: {} }),
      makeEvent(300_000, { response: { status: 200, bytes: 0 } }),
    ]);
    expect(await aggregateDownloads(pages, bundles, date)).toEqual(new Map([['a', 1]]));
  });

  it('deduplicates out-of-order retries across pages until 60 seconds of inactivity', async () => {
    const pages = readPages(
      [makeEvent(119_999), makeEvent(0), makeEvent(59_999)],
      [makeEvent(59_999), makeEvent(119_998), makeEvent(179_999)],
    );
    expect(await aggregateDownloads(pages, bundles, date)).toEqual(new Map([['a', 2]]));
  });

  it('uses overlap before midnight and excludes the next day', async () => {
    const pages = readPages([makeEvent(0), makeEvent(-1), makeEvent(DAY_MS)]);
    expect(await aggregateDownloads(pages, bundles, date)).toEqual(new Map());
  });

  it('counts each IP and bundle independently and credits each matching package once', async () => {
    const pages = readPages([
      makeEvent(0),
      makeEvent(1, { requestMetadata: { ip: '192.0.2.2' } }),
      makeEvent(2, { resource: { key: generateObjectKey(otherHash), size: 100 } }),
    ]);
    const shared = [
      ...bundles,
      ...bundles,
      { packageId: 'a', bundleHash: otherHash },
      { packageId: 'b', bundleHash: hash },
    ];
    expect(await aggregateDownloads(pages, shared, date)).toEqual(
      new Map([
        ['a', 3],
        ['b', 2],
      ]),
    );
  });

  it('ignores unrelated objects and omits packages with no downloads', async () => {
    const pages = readPages([
      makeEvent(0, { resource: { key: generateObjectKey(otherHash), size: 100 } }),
    ]);
    expect(await aggregateDownloads(pages, bundles, date)).toEqual(new Map());
  });
});
