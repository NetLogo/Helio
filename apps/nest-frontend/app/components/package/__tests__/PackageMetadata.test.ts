import { describe, expect, it } from "vitest";
import { mountSuspended } from "@nuxt/test-utils/runtime";
import PackageMetadata from "~/components/package/PackageMetadata.vue";

const details = {
  version: "1.2.0",
  license: "MIT",
  homepage: "https://example.com/flocking" as string | null,
  contributors: ["Grace Hopper", "Alan Turing"],
  publishedAt: "2026-11-01T12:00:00.000Z",
};

describe("PackageMetadata", () => {
  it("shows the version", async () => {
    const wrapper = await mountSuspended(PackageMetadata, {
      props: { details },
    });
    expect(wrapper.get('[data-testid="package-metadata-version"]').text()).toBe("1.2.0");
  });

  it("links a safe homepage", async () => {
    const wrapper = await mountSuspended(PackageMetadata, { props: { details } });
    expect(wrapper.get('[data-testid="package-homepage"]').attributes("href")).toBe(
      "https://example.com/flocking",
    );
  });

  it("drops a homepage with an unsafe protocol", async () => {
    const wrapper = await mountSuspended(PackageMetadata, {
      props: { details: { ...details, homepage: "javascript:alert(1)" } },
    });
    expect(wrapper.find('[data-testid="package-homepage"]').exists()).toBe(false);
  });

  it("shows no homepage or contributors when there are none", async () => {
    const wrapper = await mountSuspended(PackageMetadata, {
      props: { details: { ...details, homepage: null, contributors: [] } },
    });
    expect(wrapper.find('[data-testid="package-homepage"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="package-contributors"]').exists()).toBe(false);
  });

  it("omits the publish row when there is no publish date", async () => {
    const { publishedAt: _publishedAt, ...unpublished } = details;
    const wrapper = await mountSuspended(PackageMetadata, { props: { details: unpublished } });
    const published = await mountSuspended(PackageMetadata, { props: { details } });
    expect(wrapper.findAll("dt")).toHaveLength(published.findAll("dt").length - 1);
  });

  it("opens the homepage in a new tab without leaking the opener", async () => {
    const wrapper = await mountSuspended(PackageMetadata, { props: { details } });

    const link = wrapper.get('[data-testid="package-homepage"]');
    expect(link.attributes("target")).toBe("_blank");
    expect(link.attributes("rel")).toContain("noopener");
  });

  it("links a listed license and shows an unlisted one as plain text", async () => {
    const listed = await mountSuspended(PackageMetadata, { props: { details } });
    const custom = await mountSuspended(PackageMetadata, {
      props: { details: { ...details, license: "Our House License" } },
    });

    expect(listed.get('[data-testid="package-license"]').attributes("href")).toMatch(/^https:\/\//);
    expect(custom.find('[data-testid="package-license"]').exists()).toBe(false);
  });
});
