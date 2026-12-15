import httpStatus from "~/data/http-status.json";
import submissionUi from "~/features/submissions/submission-ui.json";

type SubmissionsQuery = {
  page: number;
  status?: SubmissionStatus;
  authorId?: string;
  order?: "asc" | "desc";
};

export async function createSubmission(
  metadata: SubmissionMetadata,
  file: File,
  turnstileToken: string,
): Promise<SubmissionChange> {
  const body = new FormData();
  body.append("metadata", JSON.stringify(metadata));
  body.append("file", file);
  const result = await useApi().POST("/api/v1/submissions", {
    headers: { [submissionUi.turnstileHeader]: turnstileToken },
    body: body as never,
    bodySerializer: (b) => b as unknown as FormData,
  });
  return handleApiError(result, submissionLiterals.when.submit);
}

export async function fetchSubmissions({
  page,
  status,
  authorId,
  order,
}: SubmissionsQuery): Promise<SubmissionsPage> {
  const result = await useApi().GET("/api/v1/submissions", {
    params: { query: { limit: submissionUi.pageLimit, page, status, authorId, order } },
  });
  return handleApiError(result, submissionLiterals.when.fetchSubmissions);
}

export async function fetchMySubmissions(
  page: number,
  status?: SubmissionStatus,
): Promise<SubmissionsPage> {
  const viewer = useUser().value;
  if (!isLoggedIn(viewer)) {
    throw createError({ status: httpStatus.unauthorized });
  }
  return fetchSubmissions({ page, status, authorId: viewer.user.id });
}

export async function fetchSubmission(id: string): Promise<SubmissionDetail> {
  const result = await useApi().GET("/api/v1/submissions/{id}", {
    params: { path: { id } },
  });
  return handleApiError(result, submissionLiterals.when.fetchSubmission);
}

export async function cancelSubmission(id: string): Promise<SubmissionChange> {
  const result = await useApi().POST("/api/v1/submissions/{id}/cancel", {
    params: { path: { id } },
  });
  return handleApiError(result, submissionLiterals.when.cancel);
}

export async function approveSubmission(id: string, note?: string): Promise<SubmissionChange> {
  const result = await useApi().POST("/api/v1/submissions/{id}/approve", {
    params: { path: { id } },
    body: note ? { note } : null,
  });
  return handleApiError(result, submissionLiterals.when.approve);
}

export async function rejectSubmission(id: string, note: string): Promise<SubmissionChange> {
  const result = await useApi().POST("/api/v1/submissions/{id}/reject", {
    params: { path: { id } },
    body: { note },
  });
  return handleApiError(result, submissionLiterals.when.reject);
}
