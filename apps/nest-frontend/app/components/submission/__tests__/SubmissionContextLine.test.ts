import { describe, expect, it } from "vitest";
import { mountSuspended } from "@nuxt/test-utils/runtime";
import SubmissionContextLine from "~/components/submission/SubmissionContextLine.vue";
import { makeSubmissionDetail } from "~~/tests/helpers/submissions";

const latest = {
  version: "1.1.0",
  publishedAt: "2026-09-12T10:00:00.000Z",
  bundleUrl: "https://public.example.com/objects/sha256/abc",
};

describe("SubmissionContextLine", () => {
  it("says a name not in the registry is a new package", async () => {
    const wrapper = await mountSuspended(SubmissionContextLine, {
      props: { submission: makeSubmissionDetail({ existingPackage: null }) },
    });

    expect(wrapper.find('[data-testid="context-new-name"]').exists()).toBe(true);
    expect(wrapper.find("a").exists()).toBe(false);
  });

  it("names the replaced version and links the package and its bundle", async () => {
    const submission = makeSubmissionDetail({
      name: "csv-tools",
      existingPackage: { author: { id: "user-1", name: "Ada Lovelace" }, sameAuthor: true, latest },
    });
    const wrapper = await mountSuspended(SubmissionContextLine, { props: { submission } });

    expect(wrapper.find('[data-testid="context-new-name"]').exists()).toBe(false);
    expect(wrapper.get('[data-testid="context-replaces"]').text()).toContain("1.1.0");
    expect(wrapper.get('[data-testid="context-replaces"]').text()).not.toContain("Ada Lovelace");
    expect(wrapper.find('a[href="/packages/csv-tools"]').exists()).toBe(true);
    expect(wrapper.find(`a[href="${latest.bundleUrl}"]`).exists()).toBe(true);
  });

  it("names the owner when another user owns the package", async () => {
    const submission = makeSubmissionDetail({
      existingPackage: { author: { id: "user-9", name: "Grace Hopper" }, sameAuthor: false, latest },
    });
    const wrapper = await mountSuspended(SubmissionContextLine, { props: { submission } });

    expect(wrapper.get('[data-testid="context-replaces"]').text()).toContain("Grace Hopper");
  });
});
