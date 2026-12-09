import type { SubmissionStatus } from '#prisma/index';
import { ConflictException, NotFoundException } from '#src/shared/exceptions/index.ts';

export class SubmissionNotFoundError extends NotFoundException {
  constructor(submissionId: string) {
    super(`Submission ${submissionId} not found`, undefined, { submissionId });
  }
}

export class SubmissionConflictError extends ConflictException {
  constructor(submissionId: string, to: SubmissionStatus) {
    super(`Submission ${submissionId} cannot move to ${to}`, undefined, { submissionId, to });
  }
}

// A worker whose transition lost to a cancel or a decision has nothing left to do, so its job ends instead of retrying.
export function ignoreConflict(error: unknown): void {
  if (!(error instanceof SubmissionConflictError)) throw error;
}

// 409, not 403: the moderator may approve, the submission's state (its author's ban) is what conflicts.
export class AuthorBannedError extends ConflictException {
  constructor(authorId: string) {
    super('The author of this submission is banned', undefined, { authorId });
  }
}

export class NewcomerOpenLimitError extends ConflictException {
  constructor(authorId: string, max: number) {
    super(`An author with no published version may have ${max} open submission`, undefined, {
      authorId,
      max,
    });
  }
}

export class UnpublishedNameOpenLimitError extends ConflictException {
  constructor(name: string, max: number) {
    super(`A name with no published version may have ${max} open submission`, undefined, {
      name,
      max,
    });
  }
}
