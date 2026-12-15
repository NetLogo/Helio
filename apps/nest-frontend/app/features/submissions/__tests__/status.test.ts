import { describe, expect, it } from "vitest";
import {
  canResubmit,
  getResubmitLabel,
  isInFlight,
  isSubmissionStatus,
  submissionStatusDisplay,
} from "~/features/submissions/status";
import type { SubmissionStatus } from "~/features/submissions/types";

const statuses = Object.keys(submissionStatusDisplay) as Array<SubmissionStatus>;

describe("submission status", () => {
  it.each(["pending", "processing"] as const)("treats %s as in flight", (status) => {
    expect(isInFlight(status)).toBe(true);
  });

  it("treats every other status as settled", () => {
    const settled = statuses.filter((status) => status !== "pending" && status !== "processing");
    expect(settled).not.toHaveLength(0);
    for (const status of settled) {
      expect(isInFlight(status)).toBe(false);
    }
  });

  it.each([undefined, null, 1, "", "unknown", "toString", "hasOwnProperty", ["pending"]])(
    "rejects %j",
    (value) => {
      expect(isSubmissionStatus(value)).toBe(false);
    },
  );

  it("offers a resubmit only after a rejection, a failed check or a processing error", () => {
    const resubmittable = statuses.filter(canResubmit);
    expect(resubmittable).toEqual(["rejected", "failed", "error"]);
  });

  it("words the resubmit action differently for a processing error", () => {
    expect(getResubmitLabel("error")).not.toBe(getResubmitLabel("rejected"));
    expect(getResubmitLabel("failed")).toBe(getResubmitLabel("rejected"));
  });
});
