import { describe, expect, it, vi } from 'vitest';
import { startDownloadStatistics } from '#src/workers/download-statistics.ts';

function setup() {
  const work = vi.fn();
  const schedule = vi.fn();
  const unschedule = vi.fn();
  const boss = { work, schedule, unschedule } as unknown as Dependencies['boss'];
  const logger = { info: vi.fn() } as unknown as Dependencies['logger'];
  return { boss, logger, work, schedule, unschedule };
}

describe('download statistics worker', () => {
  it('removes a previous schedule when disabled', async () => {
    const { boss, logger, work, schedule, unschedule } = setup();
    await startDownloadStatistics({ boss, logger, downloadStatisticsService: null });
    expect(unschedule).toHaveBeenCalledWith('download-statistics');
    expect(work).not.toHaveBeenCalled();
    expect(schedule).not.toHaveBeenCalled();
  });

  it('retries the day before job creation even across a year boundary', async () => {
    const { boss, logger, work, schedule } = setup();
    const aggregateDaily = vi.fn().mockRejectedValueOnce(new Error('failed')).mockResolvedValue({});
    await startDownloadStatistics({ boss, logger, downloadStatisticsService: { aggregateDaily } });
    expect(schedule).toHaveBeenCalledWith('download-statistics', '0 1 * * *', null, { tz: 'UTC' });
    const handler = work.mock.calls[0]![2];
    const job = {
      createdOn: new Date('2026-01-01T01:00:00Z'),
      signal: new AbortController().signal,
    };
    await expect(handler([job])).rejects.toThrow('failed');
    await handler([job]);
    expect(aggregateDaily).toHaveBeenCalledTimes(2);
    expect(aggregateDaily).toHaveBeenNthCalledWith(1, new Date('2025-12-31'), job.signal);
    expect(aggregateDaily).toHaveBeenNthCalledWith(2, new Date('2025-12-31'), job.signal);
  });
});
