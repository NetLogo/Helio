import type { z } from "zod";
import type { submissionMetadataSchema } from "~/features/submissions/validators";

export type SubmissionsPage = ResponseSuccessData<"GET", "/api/v1/submissions">;
export type Submission = SubmissionsPage["data"][number];
export type SubmissionDetail = ResponseSuccessData<"GET", "/api/v1/submissions/{id}">;
export type SubmissionChange = ResponseSuccessData<"POST", "/api/v1/submissions/{id}/cancel">;
export type SubmissionStatus = Submission["status"];
export type SubmissionMetadata = z.infer<typeof submissionMetadataSchema>;
