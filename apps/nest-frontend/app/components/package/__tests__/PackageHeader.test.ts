import { describe, expect, it } from "vitest";
import { mountSuspended } from "@nuxt/test-utils/runtime";
import PackageHeader from "~/components/package/PackageHeader.vue";
import type { PackageVersion } from "~/features/packages/types";

function makeDetails(overrides: Partial<PackageVersion> = {}): PackageVersion {
  return {
    name: "flocking-tools",
    version: "1.2.0",
    displayName: "Flocking Tools",
    shortDescription: "Helpers for flocking models.",
    longDescription: "",
    homepage: "https://example.com/flocking",
    license: "MIT",
    contributors: ["Grace Hopper", "Alan Turing"],
    publishedAt: "2026-11-01T12:00:00.000Z",
    bundleUrl: "https://cdn.example.com/bundle.zip",
    lockfileUrl: "https://cdn.example.com/lockfile.json",
    ...overrides,
  };
}

describe("PackageHeader", () => {
  it("hides the author when no author is given", async () => {
    const wrapper = await mountSuspended(PackageHeader, { props: { details: makeDetails() } });
    expect(wrapper.find('[data-testid="package-author"]').exists()).toBe(false);
  });

  it("shows the given author name", async () => {
    const wrapper = await mountSuspended(PackageHeader, {
      props: { details: makeDetails(), author: { name: "Ada Lovelace" } },
    });

    expect(wrapper.get('[data-testid="package-author"]').text()).toBe("Ada Lovelace");
  });

  it("shows a stand-in, not an empty name, for an author without a name", async () => {
    const wrapper = await mountSuspended(PackageHeader, {
      props: { details: makeDetails(), author: { name: null } },
    });

    const shown = wrapper.get('[data-testid="package-author"]').text();
    expect(shown).not.toBe("");
    expect(shown).not.toBe("null");
  });

  it("shows the name and version of the package", async () => {
    const wrapper = await mountSuspended(PackageHeader, {
      props: { details: makeDetails({ name: "gis-tools", version: "2.0.1" }) },
    });

    expect(wrapper.get('[data-testid="package-name"]').text()).toBe("gis-tools");
    expect(wrapper.get('[data-testid="package-version"]').text()).toBe("2.0.1");
  });
});
