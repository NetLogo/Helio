import type { SubmissionStatus } from '#prisma/index';

// Keys are targets, values are the statuses allowed to move there. submissionRepository.transition builds its WHERE from this
// table, so a change that is not listed cannot happen anywhere in the app.
export const submissionTransitions: Record<SubmissionStatus, ReadonlyArray<SubmissionStatus>> = {
  pending: [],
  // A retry re-enters from processing: the first run was aborted at expiry.
  processing: ['pending', 'processing'],
  in_review: ['processing'],
  failed: ['processing'],
  error: ['pending', 'processing'],
  approved: ['in_review'],
  rejected: ['in_review'],
  // Canceling during processing is allowed: objects are immutable and the worker's next transition conflicts and stops.
  // Canceled is final; a user who changes their mind submits again.
  canceled: ['pending', 'processing', 'in_review'],
};

// The repository uses the table directly in SQL, so this and the WHERE can never disagree.
export function canTransition(from: SubmissionStatus, to: SubmissionStatus): boolean {
  return submissionTransitions[to].includes(from);
}
