import { generateObjectKey } from '#src/modules/file/domain/object-key.ts';
import {
  type Outcome,
  processingGaveUp,
  readyForReview,
  rejectedByScanner,
  rejectedByValidator,
} from '#src/modules/submission/domain/submission-outcomes.ts';

// Every write is one transition applied from a domain Outcome, and the job's AbortSignal reaches fetch and clamd.
// A conflict propagates; the workers end the job on it.
export default function makeSubmissionProcessingService({
  transactionManager,
  fileService,
  scanner,
  processingClient,
  submissionRepository,
  submissionMailService,
}: Dependencies) {
  async function apply(submissionId: string, outcome: Outcome): Promise<void> {
    await transactionManager.run(async (ctx) => {
      const record = await submissionRepository.transition(ctx, submissionId, outcome.to, outcome.data);
      await submissionMailService.notify(record, ctx);
    });
  }

  return {
    async process(submissionId: string, signal: AbortSignal): Promise<void> {
      const started = await transactionManager.run(async (ctx) =>
        submissionRepository.transition(ctx, submissionId, 'processing'),
      );
      const bundleKey = generateObjectKey(started.bundleHash);

      if (scanner) {
        const { blob } = await fileService.download(bundleKey);
        const verdict = await scanner.scan(blob, signal);
        if (verdict.infected) return apply(submissionId, rejectedByScanner(verdict));
      }

      const result = await processingClient.process({ submissionId, bundleKey }, signal);
      if (!result.ok) return apply(submissionId, rejectedByValidator(result.result));
      // Nest hashes the lockfile itself, so the hash approve copies public is always of bytes this submission produced
      const { hash } = await fileService.store(Buffer.from(result.lockfile), 'application/json');
      return apply(submissionId, readyForReview(hash, result.result));
    },

    // Dead letter: pending or processing to error, email the submitter.
    async markErrored(submissionId: string): Promise<void> {
      return apply(submissionId, processingGaveUp());
    },
  };
}
