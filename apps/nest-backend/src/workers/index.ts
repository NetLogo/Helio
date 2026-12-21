import type { FastifyInstance } from 'fastify';
import env from '#src/config/env.ts';
import { startDownloadStatistics } from '#src/workers/download-statistics.ts';
import { startEmailSender } from '#src/workers/email-sender.ts';
import { startFileReconciler } from '#src/workers/file-reconciler.ts';
import { startPublishVersion } from '#src/workers/publish-version.ts';
import { startSubmissionDeadLetter } from '#src/workers/submission-dead-letter.ts';
import { startSubmissionProcessor } from '#src/workers/submission-processor.ts';

export async function startWorkers(fastify: FastifyInstance): Promise<void> {
  if (!env.workers.enabled) {
    fastify.log.info({
      name: 'workers',
      message: 'Workers are disabled by configuration, skipping initialization.',
    });
    return;
  }

  const {
    mailService,
    boss,
    submissionProcessingService,
    packageService,
    fileReconcilerService,
    downloadStatisticsService,
  } = fastify.diContainer.cradle;

  await Promise.all([
    startDownloadStatistics({ boss, downloadStatisticsService, logger: fastify.log }),
    startSubmissionProcessor({ boss, submissionProcessingService, logger: fastify.log }),
    startSubmissionDeadLetter({ boss, submissionProcessingService, logger: fastify.log }),
    startPublishVersion({ boss, packageService, logger: fastify.log }),
    startFileReconciler({ boss, fileReconcilerService, logger: fastify.log }),
    startEmailSender({
      boss,
      mailService,
      logger: fastify.log,
    }),
  ]);
}
