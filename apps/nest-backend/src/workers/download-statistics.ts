import workersConfig from '#src/config/workers.ts';
import { DAY_MS } from '#src/shared/utils/consts.ts';
import type { FastifyBaseLogger } from 'fastify';

const { queueName, cronExpression } = workersConfig.downloadStatistics;

export async function startDownloadStatistics({
  boss,
  downloadStatisticsService,
  logger,
}: Pick<Dependencies, 'boss' | 'downloadStatisticsService'> & { logger: FastifyBaseLogger }) {
  if (!downloadStatisticsService) {
    await boss.unschedule(queueName);
    return;
  }

  await boss.work(queueName, { includeMetadata: true }, async ([job]) => {
    if (!job) return;
    const day = new Date(job.createdOn.getTime() - DAY_MS);
    day.setUTCHours(0, 0, 0, 0);
    const summary = await downloadStatisticsService.aggregateDaily(day, job.signal);
    logger.info(summary, 'Aggregated package downloads');
  });
  await boss.schedule(queueName, cronExpression, null, { tz: 'UTC' });
}
