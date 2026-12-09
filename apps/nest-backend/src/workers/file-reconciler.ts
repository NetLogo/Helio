import workersConfig from '#src/config/workers.ts';
import type { FastifyBaseLogger } from 'fastify';
import type { PgBoss } from 'pg-boss';

const config = workersConfig.fileReconciler;

export async function startFileReconciler({
  boss,
  fileReconcilerService,
  logger,
}: {
  boss: PgBoss;
  fileReconcilerService: Dependencies['fileReconcilerService'];
  logger: FastifyBaseLogger;
}): Promise<void> {
  await boss.work(config.queueName, async () => {
    const counts = await fileReconcilerService.reconcile(new Date());
    logger.info(counts, 'Reconciled files');
  });

  await boss.schedule(config.queueName, config.cronExpression);

  logger.info('File reconciler scheduled');
}
