import type { BadgeProps } from "@nuxt/ui";
import { submissionLiterals } from "~/features/submissions/literals";
import type { SubmissionStatus } from "~/features/submissions/types";

type SubmissionStatusDisplay = { label: string; color: NonNullable<BadgeProps["color"]> };

const labels = submissionLiterals.statusLabels;

export const submissionStatusDisplay: Record<SubmissionStatus, SubmissionStatusDisplay> = {
  pending: { label: labels.pending, color: "neutral" },
  processing: { label: labels.processing, color: "neutral" },
  in_review: { label: labels.in_review, color: "info" },
  approved: { label: labels.approved, color: "success" },
  rejected: { label: labels.rejected, color: "error" },
  failed: { label: labels.failed, color: "error" },
  error: { label: labels.error, color: "error" },
  canceled: { label: labels.canceled, color: "neutral" },
};

const inFlightStatuses: ReadonlyArray<SubmissionStatus> = ["pending", "processing"];

export function isInFlight(status: SubmissionStatus): boolean {
  return inFlightStatuses.includes(status);
}

const resubmittableStatuses: ReadonlyArray<SubmissionStatus> = ["rejected", "failed", "error"];

export function canResubmit(status: SubmissionStatus): boolean {
  return resubmittableStatuses.includes(status);
}

export function getResubmitLabel(status: SubmissionStatus): string {
  return status === "error"
    ? submissionLiterals.detail.submitAgain
    : submissionLiterals.detail.submitFixed;
}

export function isApproved(status: SubmissionStatus): boolean {
  return status === "approved";
}

export function isRejected(status: SubmissionStatus): boolean {
  return status === "rejected";
}

export function isSubmissionStatus(value: unknown): value is SubmissionStatus {
  return typeof value === "string" && Object.hasOwn(submissionStatusDisplay, value);
}
