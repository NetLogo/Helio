import { describe, expect, it } from "vitest";
import { countWaitingDays, isLongWait } from "~/features/submissions/waiting";
import submissionUi from "~/features/submissions/submission-ui.json";

const now = new Date("2026-12-11T12:00:00.000Z");

describe("countWaitingDays", () => {
  it("counts whole days only", () => {
    expect(countWaitingDays("2026-12-11T00:00:00.000Z", now)).toBe(0);
    expect(countWaitingDays("2026-12-10T12:00:00.000Z", now)).toBe(1);
    expect(countWaitingDays("2026-10-28T11:00:00.000Z", now)).toBe(44);
  });

  it("returns null for a date that does not parse", () => {
    expect(countWaitingDays("not a date", now)).toBeNull();
    expect(countWaitingDays("", now)).toBeNull();
  });

  it("switches to the next day exactly at 24 hours", () => {
    expect(countWaitingDays("2026-12-10T12:00:00.001Z", now)).toBe(0);
    expect(countWaitingDays("2026-12-10T12:00:00.000Z", now)).toBe(1);
  });

  it("never goes below zero for a clock ahead of the viewer", () => {
    expect(countWaitingDays("2026-12-12T00:00:00.000Z", now)).toBe(0);
  });
});

describe("isLongWait", () => {
  it("starts at the configured threshold", () => {
    expect(isLongWait(submissionUi.waiting.longDays - 1)).toBe(false);
    expect(isLongWait(submissionUi.waiting.longDays)).toBe(true);
  });
});
