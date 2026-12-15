import type { SubmissionDetail, SubmissionMetadata } from "~/features/submissions/types";

export function pickSubmissionMetadata(submission: SubmissionDetail): SubmissionMetadata {
  return {
    name: submission.name,
    version: submission.version,
    displayName: submission.displayName,
    shortDescription: submission.shortDescription,
    longDescription: submission.longDescription,
    contributors: [...submission.contributors],
    homepage: submission.homepage ?? undefined,
    license: submission.license,
  };
}
