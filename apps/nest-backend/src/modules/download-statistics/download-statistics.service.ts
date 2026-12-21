import rules from '#src/config/rules.ts';
import { aggregateDownloads } from '#src/modules/download-statistics/aggregate-downloads.ts';
import { DAY_MS } from '#src/shared/utils/consts.ts';

export default function makeDownloadStatisticsService({
  cloudflareService,
  downloadStatisticsRepository,
}: Pick<Dependencies, 'cloudflareService' | 'downloadStatisticsRepository'>) {
  if (!cloudflareService) return null;

  return {
    async aggregateDaily(date: Date, signal?: AbortSignal) {
      const start = date.getTime();
      const from = new Date(start - rules.download.deduplicationWindowMs);
      const to = new Date(start + DAY_MS);
      const now = Date.now();
      if (start % DAY_MS !== 0 || to.getTime() > now || now - start >= 7 * DAY_MS) {
        throw new Error('Expected a completed UTC day within R2 log retention');
      }

      const bundles = await downloadStatisticsRepository.findBundles(to);
      const pages = cloudflareService.getAccessLogs(from, to, signal);
      const counts = await aggregateDownloads(pages, bundles, date);
      signal?.throwIfAborted();
      await downloadStatisticsRepository.replaceDailyCounts(date, counts);
      return {
        date,
        packages: counts.size,
        downloads: [...counts.values()].reduce((a, b) => a + b, 0),
      };
    },
  };
}
