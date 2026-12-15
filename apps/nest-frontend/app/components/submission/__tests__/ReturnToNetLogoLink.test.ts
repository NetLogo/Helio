import { describe, expect, it } from "vitest";
import { mountSuspended } from "@nuxt/test-utils/runtime";
import ReturnToNetLogoLink from "~/components/submission/ReturnToNetLogoLink.vue";

describe("ReturnToNetLogoLink", () => {
  it("renders nothing for a refused url", async () => {
    const wrapper = await mountSuspended(ReturnToNetLogoLink, {
      props: { url: "https://evil.example.com/steal" },
    });
    expect(wrapper.find("a").exists()).toBe(false);
  });

  it("renders nothing without a url", async () => {
    const wrapper = await mountSuspended(ReturnToNetLogoLink, { props: { url: null } });
    expect(wrapper.find("a").exists()).toBe(false);
  });
});
