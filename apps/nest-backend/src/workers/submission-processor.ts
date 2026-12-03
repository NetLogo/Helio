import workersConfig from '#src/config/workers.ts';
import type { FastifyBaseLogger } from 'fastify';
import type { PgBoss } from 'pg-boss';

const config = workersConfig.processSubmission;

export async function startSubmissionProcessor({
  boss,
  logger,
}: {
  boss: PgBoss;
  logger: FastifyBaseLogger;
}): Promise<void> {
  await boss.work(
    config.queueName,
    {
      localConcurrency: config.work.localConcurrency,
    },
    async () => {
      throw new Error('not implemented');
    },
  );

  logger.info('Submission processor started');
}
