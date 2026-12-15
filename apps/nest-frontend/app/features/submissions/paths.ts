export const submitPath = "/submit";
export const submissionsPath = "/submissions";

export function buildSubmissionPath(id: string): string {
  return `${submissionsPath}/${encodeURIComponent(id)}`;
}

export const resubmitQueryKey = "from";
export const newVersionQueryKey = "name";
export const receivedStateKey = "submissionReceived";

export function buildResubmitLocation(id: string) {
  return { path: submitPath, query: { [resubmitQueryKey]: id } };
}

export function buildNewVersionLocation(name: string) {
  return { path: submitPath, query: { [newVersionQueryKey]: name } };
}
