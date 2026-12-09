import workersConfig from '#src/config/workers.ts';
import { ignoreConflict } from '#src/modules/submission/domain/submission.errors.ts';
import type { ProcessSubmissionJob } from '#src/modules/submission/domain/submission.types.ts';
import type { FastifyBaseLogger } from 'fastify';
import type { PgBoss } from 'pg-boss';

const config = workersConfig.processSubmission;

export async function startSubmissionProcessor({
  boss,
  submissionProcessingService,
  logger,
}: {
  boss: PgBoss;
  submissionProcessingService: Dependencies['submissionProcessingService'];
  logger: FastifyBaseLogger;
}): Promise<void> {
  await boss.work<ProcessSubmissionJob>(
    config.queueName,
    { localConcurrency: config.work.localConcurrency },
    async (jobs) => {
      // Accepted race: the download and the final transaction ignore the signal, so a write after a timeout can land.
      // The state table turns it into a conflict or a repeat of a finished move.
      for (const job of jobs) {
        await submissionProcessingService
          .process(job.data.submissionId, job.signal)
          .catch(ignoreConflict);
      }
    },
  );

  logger.info('Submission processor started');
}
