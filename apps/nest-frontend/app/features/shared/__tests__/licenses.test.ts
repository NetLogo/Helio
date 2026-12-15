import { describe, expect, it } from "vitest";
import licenses from "~/features/shared/licenses.json";
import { buildLicenseUrl, listLicenseGroups } from "~/features/shared/licenses";

const labels = { common: "Common licenses", all: "All licenses" };

function listGroupValues(current: string) {
  return listLicenseGroups(current, labels).map((group) =>
    group.map((item) => ("value" in item ? item.value : item.label)),
  );
}

describe("listLicenseGroups", () => {
  it("lists the common licenses first under their own label", () => {
    expect(listGroupValues("")[0]).toEqual([
      labels.common,
      "MIT",
      "Apache-2.0",
      "GPL-3.0",
      "BSD-3-Clause",
      "CC0-1.0",
    ]);
  });

  it("lists every other license once under all licenses", () => {
    const [common = [], all = []] = listGroupValues("");
    expect(all[0]).toBe(labels.all);
    expect(all.filter((value) => common.includes(value))).toEqual([]);
  });

  it("lists every known license exactly once across both groups", () => {
    const [common = [], all = []] = listGroupValues("");
    const listed = [...common.slice(1), ...all.slice(1)];

    expect([...listed].sort()).toEqual(licenses.map(({ id }) => id).sort());
  });

  it("adds no custom entry when the current license is a common one", () => {
    const [common = [], all = []] = listGroupValues("MIT");

    expect(common).toContain("MIT");
    expect(all).not.toContain("MIT");
    expect(listGroupValues("MIT")[1]).toEqual(listGroupValues("")[1]);
  });

  it("adds no custom entry for an empty current license", () => {
    expect(listGroupValues("")[1]).toEqual(listGroupValues("Apache-2.0")[1]);
  });

  it("appends a custom id to all licenses so it can show as selected", () => {
    expect(listLicenseGroups("Custom-1.0", labels)[1]?.at(-1)).toEqual({
      label: "Custom-1.0",
      value: "Custom-1.0",
    });
  });
});

describe("buildLicenseUrl", () => {
  it("links a known SPDX id to its text", () => {
    expect(buildLicenseUrl("Apache-2.0")).toBe("https://spdx.org/licenses/Apache-2.0.html");
  });

  it("returns null for an empty license", () => {
    expect(buildLicenseUrl("")).toBeNull();
  });

  it("returns null for a custom license", () => {
    expect(buildLicenseUrl("My Custom License")).toBeNull();
  });
});
