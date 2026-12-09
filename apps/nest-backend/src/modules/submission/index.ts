import type makeSubmissionRepository from '#src/modules/submission/database/submission.repository.ts';
import type makeSubmissionMailService from '#src/modules/submission/submission-mail.service.ts';
import type makeSubmissionMapper from '#src/modules/submission/submission.mapper.ts';

declare global {
  export interface Dependencies {
    submissionRepository: ReturnType<typeof makeSubmissionRepository>;
    submissionMailService: ReturnType<typeof makeSubmissionMailService>;
    submissionMapper: ReturnType<typeof makeSubmissionMapper>;
  }
}
