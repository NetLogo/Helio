import { describe, expect, it } from "vitest";
import { mountSuspended } from "@nuxt/test-utils/runtime";
import PackageAvailabilityHint from "~/components/submission/PackageAvailabilityHint.vue";

describe("PackageAvailabilityHint", () => {
  it("links the existing package from a blocking hint", async () => {
    const wrapper = await mountSuspended(PackageAvailabilityHint, {
      props: {
        hint: {
          text: "This name is already used by another author's package.",
          icon: "i-lucide-circle-x",
          class: "text-error",
          blocking: true,
          link: { label: "View gis-tools", to: "/packages/gis-tools" },
        },
      },
    });

    expect(wrapper.find('a[href="/packages/gis-tools"]').exists()).toBe(true);
  });
});
