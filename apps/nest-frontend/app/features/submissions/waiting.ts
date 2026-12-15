import submissionUi from "~/features/submissions/submission-ui.json";

export function countWaitingDays(createdAt: string, now: Date): number | null {
  const createdAtMs = new Date(createdAt).getTime();
  if (Number.isNaN(createdAtMs)) return null;
  const waitedMs = now.getTime() - createdAtMs;
  return Math.max(0, Math.floor(waitedMs / submissionUi.waiting.dayMs));
}

export function isLongWait(days: number): boolean {
  return days >= submissionUi.waiting.longDays;
}
