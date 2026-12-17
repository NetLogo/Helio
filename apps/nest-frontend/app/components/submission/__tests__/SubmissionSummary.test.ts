import { describe, expect, it } from "vitest";
import { mountSuspended } from "@nuxt/test-utils/runtime";
import SubmissionSummary from "~/components/submission/SubmissionSummary.vue";
import { makeSubmissionDetail } from "~~/tests/helpers/submissions";

describe("SubmissionSummary", () => {
  it("shows the verifier rejection as plain text instead of the generic failure note", async () => {
    const processingResult = "Missing package.ini\nExpected <code> at the archive root.";
    const submission = makeSubmissionDetail({
      status: "failed",
      processingResult,
      note: "Rejected by the validator",
      decidedById: null,
    });
    const wrapper = await mountSuspended(SubmissionSummary, { props: { submission } });
    const note = wrapper.get('[data-testid="submission-note"]');
    expect(note.get("p").element.textContent).toBe(processingResult);
    expect(note.find("code").exists()).toBe(false);
  });

  it("keeps internal processing errors out of the automated note", async () => {
    const submission = makeSubmissionDetail({
      status: "error",
      processingResult: "Internal verifier failure",
      note: "Processing gave up after repeated failures",
      decidedById: null,
    });
    const wrapper = await mountSuspended(SubmissionSummary, { props: { submission } });
    expect(wrapper.text()).not.toContain("Internal verifier failure");
    expect(wrapper.text()).toContain("Processing gave up after repeated failures");
  });

  it.each([null, "   ", { checks: [] }])("falls back to the automated note for %j", async (processingResult) => {
    const submission = makeSubmissionDetail({
      status: "failed",
      processingResult,
      note: "The bundle has no manifest.",
      decidedById: null,
    });
    const wrapper = await mountSuspended(SubmissionSummary, { props: { submission } });

    expect(wrapper.get('[data-testid="submission-note"]').attributes("data-source")).toBe("automated");
    expect(wrapper.get('[data-testid="submission-note"]').text()).toContain("The bundle has no manifest.");
  });

  it("labels a note from a moderator as their decision", async () => {
    const submission = makeSubmissionDetail({
      status: "rejected",
      note: "Please add a license file.",
      decidedById: "mod-1",
      decidedAt: "2026-12-02T10:00:00.000Z",
    });
    const wrapper = await mountSuspended(SubmissionSummary, { props: { submission } });

    expect(wrapper.get('[data-testid="submission-note"]').attributes("data-source")).toBe("moderator");
    expect(wrapper.find('[data-testid="decided-at"]').exists()).toBe(true);
  });

  it("shows no note section when there is no note", async () => {
    const wrapper = await mountSuspended(SubmissionSummary, {
      props: { submission: makeSubmissionDetail() },
    });

    expect(wrapper.find('[data-testid="submission-note"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="decided-at"]').exists()).toBe(false);
  });
});
