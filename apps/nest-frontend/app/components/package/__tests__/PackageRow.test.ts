import { describe, expect, it } from "vitest";
import { mountSuspended } from "@nuxt/test-utils/runtime";
import PackageRow from "~/components/package/PackageRow.vue";

const item = {
  name: "gis-tools",
  displayName: "GIS Tools",
  shortDescription: "Read shapefiles into patches.",
  author: { id: "author-1", name: "Ada" },
  downloads30d: 0,
  versions: ["1.0.0", "0.9.0"],
  publishedAt: "2026-11-02T10:00:00.000Z",
};

describe("PackageRow", () => {
  it("links to the package detail page with the latest version", async () => {
    const wrapper = await mountSuspended(PackageRow, { props: { item } });

    expect(wrapper.find("a").attributes("href")).toBe("/packages/gis-tools");
    expect(wrapper.get('[data-testid="row-name"]').text()).toBe("gis-tools");
    expect(wrapper.get('[data-testid="row-version"]').text()).toContain("1.0.0");
  });

  it("carries the test id of its caller", async () => {
    const wrapper = await mountSuspended(PackageRow, {
      props: { item },
      attrs: { "data-testid": "caller-row" },
    });

    expect(wrapper.find('a[data-testid="caller-row"]').exists()).toBe(true);
  });
});
