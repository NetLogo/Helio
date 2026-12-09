import type makeSubmissionRepository from '#src/modules/submission/database/submission.repository.ts';
import type makeSubmissionMailService from '#src/modules/submission/submission-mail.service.ts';

declare global {
  export interface Dependencies {
    submissionRepository: ReturnType<typeof makeSubmissionRepository>;
    submissionMailService: ReturnType<typeof makeSubmissionMailService>;
  }
}
