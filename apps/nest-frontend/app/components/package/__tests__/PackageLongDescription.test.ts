import { describe, expect, it } from "vitest";
import { mountSuspended } from "@nuxt/test-utils/runtime";
import PackageLongDescription from "~/components/package/PackageLongDescription.vue";

describe("PackageLongDescription", () => {
  it("drops raw HTML from the description", async () => {
    const wrapper = await mountSuspended(PackageLongDescription, {
      props: { description: "Before\n\n<img src=x onerror=alert(1)>\n\n<script>alert(1)</script>\n\nAfter" },
    });
    const body = wrapper.get('[data-testid="long-description"]');
    expect(body.find("img").exists()).toBe(false);
    expect(body.find("script").exists()).toBe(false);
    expect(body.text()).toContain("Before");
    expect(body.text()).toContain("After");
  });

  it("renders nothing for a blank description", async () => {
    const wrapper = await mountSuspended(PackageLongDescription, { props: { description: "  \n " } });
    expect(wrapper.find('[data-testid="long-description"]').exists()).toBe(false);
  });
});
