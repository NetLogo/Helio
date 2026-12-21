import { describe, expect, it, vi } from 'vitest';
import type { TransactionContext } from '#src/shared/db/transaction.port.ts';
import makeDownloadStatisticsRepository from './download-statistics.repository.ts';

const statistics = { deleteMany: vi.fn(), createMany: vi.fn() };
const packageVersion = { findMany: vi.fn() };

vi.mock('#src/shared/db/prisma-transaction.manager.ts', () => ({
  resolveTransaction: () => ({ packageDownloadStatistic: statistics, packageVersion }),
}));

const repository = makeDownloadStatisticsRepository({
  transactionManager: { run: (fn) => fn({} as TransactionContext) },
});
const date = new Date('2026-12-19');

describe('download statistics repository', () => {
  it('looks up distinct bundles published before the cutoff', async () => {
    await repository.findBundles(date);
    expect(packageVersion.findMany).toHaveBeenCalledWith({
      where: { publishedAt: { lt: date } },
      distinct: ['packageId', 'bundleHash'],
      select: { packageId: true, bundleHash: true },
    });
  });

  it('replaces counts for one day including an empty rerun', async () => {
    await repository.replaceDailyCounts(date, new Map([['csv', 3]]));
    await repository.replaceDailyCounts(date, new Map());
    expect(statistics.deleteMany).toHaveBeenCalledTimes(2);
    expect(statistics.deleteMany).toHaveBeenLastCalledWith({ where: { date } });
    expect(statistics.createMany).toHaveBeenCalledExactlyOnceWith({
      data: [{ packageId: 'csv', date, downloads: 3 }],
    });
  });
});
