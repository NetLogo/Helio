import { afterEach, describe, expect, it, vi } from 'vitest';
import makeDownloadStatisticsService from './download-statistics.service.ts';

const day = new Date('2026-12-20T00:00:00Z');
const next = new Date('2026-12-21T00:00:00Z');

function setup() {
  vi.useFakeTimers({ now: new Date('2026-12-21T01:00:00Z') });
  const getAccessLogs = vi.fn(async function* () {
    yield [];
  });
  const findBundles = vi.fn().mockResolvedValue([]);
  const replaceDailyCounts = vi.fn();
  const service = makeDownloadStatisticsService({
    cloudflareService: { getAccessLogs },
    downloadStatisticsRepository: { findBundles, replaceDailyCounts },
  })!;
  return { service, getAccessLogs, findBundles, replaceDailyCounts };
}

describe('download statistics', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('reads a minute of overlap and replaces a completed empty day', async () => {
    const { service, getAccessLogs, findBundles, replaceDailyCounts } = setup();
    expect(await service.aggregateDaily(day)).toEqual({ date: day, packages: 0, downloads: 0 });
    expect(findBundles).toHaveBeenCalledWith(next);
    expect(getAccessLogs).toHaveBeenCalledWith(new Date('2026-12-19T23:59:00Z'), next, undefined);
    expect(replaceDailyCounts).toHaveBeenCalledWith(day, new Map());
  });

  it('never replaces counts after job cancellation', async () => {
    const { service, replaceDailyCounts } = setup();
    await expect(service.aggregateDaily(day, AbortSignal.abort())).rejects.toThrow();
    expect(replaceDailyCounts).not.toHaveBeenCalled();
  });

  it('preserves existing counts when a later page fails', async () => {
    const { service, getAccessLogs, replaceDailyCounts } = setup();
    getAccessLogs.mockImplementation(async function* () {
      yield [];
      throw new Error('timeout');
    });
    await expect(service.aggregateDaily(day)).rejects.toThrow('timeout');
    expect(replaceDailyCounts).not.toHaveBeenCalled();
  });

  it.each([next, new Date('2026-12-14'), new Date('2026-12-20T12:00:00Z')])(
    'rejects unfinished or unavailable reporting days (%s)',
    async (date) => {
      const { service, findBundles } = setup();
      await expect(service.aggregateDaily(date)).rejects.toThrow('completed UTC day');
      expect(findBundles).not.toHaveBeenCalled();
    },
  );
});
