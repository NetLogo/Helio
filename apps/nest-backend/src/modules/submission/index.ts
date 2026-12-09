import type makeSubmissionRepository from '#src/modules/submission/database/submission.repository.ts';
import type makeSubmissionMailService from '#src/modules/submission/submission-mail.service.ts';
import type makeSubmissionProcessingService from '#src/modules/submission/submission-processing.service.ts';
import type makeSubmissionMapper from '#src/modules/submission/submission.mapper.ts';
import type makeSubmissionService from '#src/modules/submission/submission.service.ts';

declare global {
  export interface Dependencies {
    submissionRepository: ReturnType<typeof makeSubmissionRepository>;
    submissionMailService: ReturnType<typeof makeSubmissionMailService>;
    submissionMapper: ReturnType<typeof makeSubmissionMapper>;
    submissionService: ReturnType<typeof makeSubmissionService>;
    submissionProcessingService: ReturnType<typeof makeSubmissionProcessingService>;
  }
}
