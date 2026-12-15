import { describe, expect, it } from "vitest";
import { mountSuspended } from "@nuxt/test-utils/runtime";
import SubmissionStatusStrip from "~/components/submission/SubmissionStatusStrip.vue";

describe("SubmissionStatusStrip", () => {
  it("dates a moderator rejection", async () => {
    const wrapper = await mountSuspended(SubmissionStatusStrip, {
      props: { status: "rejected", decidedAt: "2026-11-11T12:00:00.000Z" },
    });

    expect(wrapper.find("time").attributes("datetime")).toBe("2026-11-11T12:00:00.000Z");
  });

  it("names a failed check without an explaining line", async () => {
    const wrapper = await mountSuspended(SubmissionStatusStrip, {
      props: { status: "failed", decidedAt: null },
    });

    expect(wrapper.find('[data-testid="strip-title"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="strip-body"]').exists()).toBe(false);
  });

  it("explains the wait while in review", async () => {
    const wrapper = await mountSuspended(SubmissionStatusStrip, {
      props: { status: "in_review", decidedAt: null },
    });

    expect(wrapper.find('[data-testid="strip-title"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="strip-body"]').exists()).toBe(true);
  });

  it("renders nothing for a canceled submission", async () => {
    const wrapper = await mountSuspended(SubmissionStatusStrip, {
      props: { status: "canceled", decidedAt: null },
    });

    expect(wrapper.find("section").exists()).toBe(false);
  });
});
