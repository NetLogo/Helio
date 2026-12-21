import rules from '#src/config/rules.ts';
import type { R2AccessLog } from '#src/modules/cloudflare/cloudflare.schemas.ts';
import { generateObjectKey } from '#src/modules/file/domain/object-key.ts';
import { DAY_MS } from '#src/shared/utils/consts.ts';

type Bundle = { packageId: string; bundleHash: string };
type BundleActivity = { packages: Set<string>; timestampsByIp: Map<string, Array<number>> };

function indexBundles(bundles: ReadonlyArray<Bundle>) {
  const index = new Map<string, BundleActivity>();
  for (const { packageId, bundleHash } of bundles) {
    const key = generateObjectKey(bundleHash);
    const activity = index.get(key);
    if (activity) activity.packages.add(packageId);
    else index.set(key, { packages: new Set([packageId]), timestampsByIp: new Map() });
  }
  return index;
}

function recordDownload(activity: BundleActivity, event: R2AccessLog) {
  const { requestMetadata, resource, response, $metadata } = event;
  if (!requestMetadata.ip || resource.size === 0) return;
  if (response.status !== 200 && response.status !== 206) return;
  if (response.bytes / resource.size < rules.download.minimumRatio) return;

  const timestamp = Number(BigInt($metadata.timestampNs) / 1_000_000n);
  const times = activity.timestampsByIp.get(requestMetadata.ip);
  if (times) times.push(timestamp);
  else activity.timestampsByIp.set(requestMetadata.ip, [timestamp]);
}

function countDownloads(activity: BundleActivity, start: number) {
  let count = 0;
  for (const times of activity.timestampsByIp.values()) {
    let previous = -Infinity;
    for (const time of times.sort((a, b) => a - b)) {
      if (time >= start + DAY_MS) break;
      if (time >= start && time - previous >= rules.download.deduplicationWindowMs) count++;
      previous = time;
    }
  }
  return count;
}

export async function aggregateDownloads(
  pages: AsyncIterable<Array<R2AccessLog>>,
  bundles: ReadonlyArray<Bundle>,
  date: Date,
): Promise<Map<string, number>> {
  const index = indexBundles(bundles);
  for await (const page of pages) {
    for (const event of page) {
      const activity = index.get(event.resource.key);
      if (activity) recordDownload(activity, event);
    }
  }

  const counts = new Map<string, number>();
  for (const activity of index.values()) {
    const count = countDownloads(activity, date.getTime());
    if (count === 0) continue;
    for (const id of activity.packages) counts.set(id, (counts.get(id) ?? 0) + count);
  }
  return counts;
}
