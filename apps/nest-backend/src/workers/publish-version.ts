import workersConfig from '#src/config/workers.ts';
import type { PublishVersionJob } from '#src/modules/package/domain/package.types.ts';
import type { FastifyBaseLogger } from 'fastify';
import type { PgBoss } from 'pg-boss';

const config = workersConfig.publishVersion;

export async function startPublishVersion({
  boss,
  packageService,
  logger,
}: {
  boss: PgBoss;
  packageService: Dependencies['packageService'];
  logger: FastifyBaseLogger;
}): Promise<void> {
  await boss.work<PublishVersionJob>(
    config.queueName,
    { localConcurrency: config.work.localConcurrency },
    async (jobs) => {
      for (const job of jobs) await packageService.publishVersion(job.data.versionId);
    },
  );

  logger.info('Publish version worker started');
}
