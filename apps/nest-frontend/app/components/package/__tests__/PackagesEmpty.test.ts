import { describe, expect, it } from "vitest";
import { mountSuspended } from "@nuxt/test-utils/runtime";
import PackagesEmpty from "~/components/package/PackagesEmpty.vue";

describe("PackagesEmpty", () => {
  it("reports an empty registry without a keyword", async () => {
    const wrapper = await mountSuspended(PackagesEmpty);

    expect(wrapper.find('[data-testid="packages-empty"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="packages-no-matches"]').exists()).toBe(false);
  });

  it("names the keyword when nothing matches", async () => {
    const wrapper = await mountSuspended(PackagesEmpty, { props: { keyword: "zzz" } });

    expect(wrapper.get('[data-testid="packages-no-matches"]').text()).toContain("zzz");
    expect(wrapper.find('[data-testid="packages-empty"]').exists()).toBe(false);
  });

  it("carries the test id of its caller in place of its own", async () => {
    const wrapper = await mountSuspended(PackagesEmpty, {
      props: { keyword: "zzz" },
      attrs: { "data-testid": "caller-empty" },
    });

    expect(wrapper.find('[data-testid="caller-empty"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="packages-no-matches"]').exists()).toBe(false);
  });
});
