import workersConfig from '#src/config/workers.ts';
import { ignoreConflict } from '#src/modules/submission/domain/submission.errors.ts';
import type { ProcessSubmissionJob } from '#src/modules/submission/domain/submission.types.ts';
import { getDeadLetterQueueName } from '#src/workers/queues.ts';
import type { FastifyBaseLogger } from 'fastify';
import type { PgBoss } from 'pg-boss';

const config = workersConfig.processSubmission;

export async function startSubmissionDeadLetter({
  boss,
  submissionProcessingService,
  logger,
}: {
  boss: PgBoss;
  submissionProcessingService: Dependencies['submissionProcessingService'];
  logger: FastifyBaseLogger;
}): Promise<void> {
  await boss.work<ProcessSubmissionJob>(getDeadLetterQueueName(config.queueName), async (jobs) => {
    for (const job of jobs) {
      logger.error(
        { submissionId: job.data.submissionId, jobId: job.id },
        'Submission processing gave up',
      );
      await submissionProcessingService.markErrored(job.data.submissionId).catch(ignoreConflict);
    }
  });

  logger.info('Submission dead letter handler started');
}
