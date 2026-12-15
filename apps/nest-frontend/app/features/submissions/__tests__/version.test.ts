import { describe, expect, it } from "vitest";
import { normalizeVersion } from "~/features/submissions/version";

describe("normalizeVersion", () => {
  it.each([
    ["1.0", "1.0.0"],
    ["0.9", "0.9.0"],
    ["12.34", "12.34.0"],
    ["1.2.0", "1.2.0"],
    ["0.0.0", "0.0.0"],
    ["10.20.30", "10.20.30"],
  ])("turns %s into %s", (input, canonical) => {
    expect(normalizeVersion(input)).toBe(canonical);
  });

  it.each([
    "",
    "1",
    "01.2.0",
    "1.02",
    "1.2.03",
    "1.2.0.1",
    "1.2.0-beta",
    "1.2.0+build.5",
    "1.0+build.5",
    "v1.2.0",
    " 1.2.0",
    "1.2.0\n",
    "1..0",
    "1.2.",
  ])("returns null for %j", (input) => {
    expect(normalizeVersion(input)).toBeNull();
  });
});
