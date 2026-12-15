import { describe, expect, it } from "vitest";
import { mountSuspended } from "@nuxt/test-utils/runtime";
import PackageVersionsTable from "~/components/package/PackageVersionsTable.vue";

const versions = [
  { version: "2.0.0", publishedAt: "2026-11-03T12:00:00.000Z" },
  { version: "1.10.0", publishedAt: "2026-11-02T12:00:00.000Z" },
  { version: "1.2.0", publishedAt: "2026-11-01T12:00:00.000Z" },
];

describe("PackageVersionsTable", () => {
  it("links each version to its page and shows it unchanged", async () => {
    const wrapper = await mountSuspended(PackageVersionsTable, {
      props: {
        name: "flocking-tools",
        author: "Ada Lovelace",
        versions: [{ version: "1.0.0", publishedAt: "2026-11-01T12:00:00.000Z" }],
      },
    });
    const link = wrapper.get('[data-testid="version-link"]');
    expect(link.attributes("href")).toBe("/packages/flocking-tools/versions/1.0.0");
    expect(link.text()).toBe("1.0.0");
  });
});

describe("PackageVersionsTable moderation column", () => {
  it("offers Unpublish on every listed version to a moderator", async () => {
    const wrapper = await mountSuspended(PackageVersionsTable, {
      props: { name: "flocking-tools", versions, author: "Ada Lovelace", canUnpublish: true },
    });
    expect(wrapper.findAll("th")).toHaveLength(3);
    expect(wrapper.findAll('[data-testid="unpublish-version"]')).toHaveLength(versions.length);
  });

  it("leaves the column out for everyone else", async () => {
    const wrapper = await mountSuspended(PackageVersionsTable, {
      props: { name: "flocking-tools", versions, author: "Ada Lovelace" },
    });
    expect(wrapper.findAll("th")).toHaveLength(2);
    expect(wrapper.find('[data-testid="unpublish-version"]').exists()).toBe(false);
  });
});

describe("PackageVersionsTable without versions", () => {
  it("lists no version links", async () => {
    const wrapper = await mountSuspended(PackageVersionsTable, {
      props: { name: "flocking-tools", versions: [], author: "Ada Lovelace" },
    });

    expect(wrapper.find('[data-testid="version-link"]').exists()).toBe(false);
  });
});
