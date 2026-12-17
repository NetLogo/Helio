import type { SubmissionStatus } from '#prisma/index';
import type { TransitionData } from '#src/modules/submission/domain/submission.types.ts';

export type Outcome = { to: SubmissionStatus; data: TransitionData };

export function rejectedByScanner(verdict: { infected: true; signature: string }): Outcome {
  return {
    to: 'failed',
    data: { scanResult: verdict, note: `Rejected by the virus scanner: ${verdict.signature}` },
  };
}

export function rejectedByValidator(result: string): Outcome {
  const note = result.trim() || 'Rejected by the validator';
  return { to: 'failed', data: { processingResult: result, note } };
}

export function readyForReview(lockfileHash: string): Outcome {
  return { to: 'in_review', data: { lockfileHash } };
}

export function processingGaveUp(): Outcome {
  return { to: 'error', data: { note: 'Processing gave up after repeated failures' } };
}
