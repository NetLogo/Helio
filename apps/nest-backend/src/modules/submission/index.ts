import type makeSubmissionRepository from '#src/modules/submission/database/submission.repository.ts';

declare global {
  export interface Dependencies {
    submissionRepository: ReturnType<typeof makeSubmissionRepository>;
  }
}
