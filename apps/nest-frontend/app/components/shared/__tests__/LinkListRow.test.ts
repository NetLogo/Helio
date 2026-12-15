import { describe, expect, it } from "vitest";
import { mountSuspended } from "@nuxt/test-utils/runtime";
import LinkListRow from "~/components/shared/LinkListRow.vue";

const baseProps = {
  to: "/packages/gis-tools",
  name: "gis-tools",
  dateLabel: "Published",
  datetime: "2026-11-02T10:00:00.000Z",
  description: "Read shapefiles into patches.",
};

describe("LinkListRow", () => {
  it("links to its target with the name and description", async () => {
    const wrapper = await mountSuspended(LinkListRow, { props: baseProps });

    expect(wrapper.find("a").attributes("href")).toBe("/packages/gis-tools");
    expect(wrapper.get('[data-testid="row-name"]').text()).toBe("gis-tools");
    expect(wrapper.text()).toContain("Read shapefiles into patches.");
  });

  it("shows the version", async () => {
    const wrapper = await mountSuspended(LinkListRow, { props: { ...baseProps, version: "2.1.0" } });

    expect(wrapper.get('[data-testid="row-version"]').text()).toContain("2.1.0");
  });

  it("omits the version when there is none", async () => {
    const wrapper = await mountSuspended(LinkListRow, { props: baseProps });

    expect(wrapper.find('[data-testid="row-version"]').exists()).toBe(false);
  });

  it("shows the date without a time", async () => {
    const wrapper = await mountSuspended(LinkListRow, { props: baseProps });

    expect(wrapper.find("time").attributes("datetime")).toBe("2026-11-02T10:00:00.000Z");
    expect(wrapper.find("time").text()).toContain("2026");
    expect(wrapper.find("time").text()).not.toMatch(/\d:\d\d/);
  });

  it("hides the author when none is given", async () => {
    const wrapper = await mountSuspended(LinkListRow, { props: baseProps });

    expect(wrapper.find('[data-testid="row-author"]').exists()).toBe(false);
  });

  it("shows the author when given", async () => {
    const wrapper = await mountSuspended(LinkListRow, { props: { ...baseProps, author: "Ada Lovelace" } });

    expect(wrapper.get('[data-testid="row-author"]').text()).toContain("Ada Lovelace");
  });

  it("shows a stand-in, not an empty or literal null, when the author has no name", async () => {
    const wrapper = await mountSuspended(LinkListRow, { props: { ...baseProps, author: null } });

    const shown = wrapper.get('[data-testid="row-author"]').text();
    expect(shown).not.toBe("");
    expect(shown).not.toContain("null");
  });
});
