import type { Prisma, SubmissionStatus } from '#prisma/index';
import type { TransitionData } from '#src/modules/submission/domain/submission.types.ts';

// How each processing result ends, as data, so the service applies an Outcome in one place.
export type Outcome = { to: SubmissionStatus; data: TransitionData };

export function rejectedByScanner(verdict: { infected: true; signature: string }): Outcome {
  return { to: 'failed', data: { scanResult: verdict, note: `Rejected by the virus scanner: ${verdict.signature}` } };
}

export function rejectedByValidator(result: Prisma.InputJsonValue): Outcome {
  return { to: 'failed', data: { processingResult: result, note: 'Rejected by the validator' } };
}

export function readyForReview(lockfileHash: string, result: Prisma.InputJsonValue): Outcome {
  return { to: 'in_review', data: { lockfileHash, processingResult: result } };
}

export function processingGaveUp(): Outcome {
  return { to: 'error', data: { note: 'Processing gave up after repeated failures' } };
}
