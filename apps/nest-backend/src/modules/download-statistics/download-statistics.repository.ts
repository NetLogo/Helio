import { resolveTransaction } from '#src/shared/db/prisma-transaction.manager.ts';
import type { TransactionManager } from '#src/shared/db/transaction.port.ts';

export default function makeDownloadStatisticsRepository({
  transactionManager,
}: {
  transactionManager: TransactionManager;
}) {
  return {
    async findBundles(before: Date) {
      return transactionManager.run(async (ctx) =>
        resolveTransaction(ctx).packageVersion.findMany({
          where: { publishedAt: { lt: before } },
          distinct: ['packageId', 'bundleHash'],
          select: { packageId: true, bundleHash: true },
        }),
      );
    },

    async replaceDailyCounts(date: Date, counts: ReadonlyMap<string, number>): Promise<void> {
      const data = Array.from(counts, ([packageId, downloads]) => ({ packageId, date, downloads }));
      await transactionManager.run(async (ctx) => {
        const statistics = resolveTransaction(ctx).packageDownloadStatistic;
        await statistics.deleteMany({ where: { date } });
        if (data.length) await statistics.createMany({ data });
      });
    },
  };
}
