import { describe, expect, it } from "vitest";
import { buildPackagePath, buildVersionPath } from "~/features/packages/paths";

describe("package paths", () => {
  it("encodes a slash and a space in the name", () => {
    expect(buildPackagePath("a/b c")).toBe("/packages/a%2Fb%20c");
  });

  it("encodes the name and appends the version in the version path", () => {
    expect(buildVersionPath("a/b c", "1.0.0")).toBe("/packages/a%2Fb%20c/versions/1.0.0");
  });
});
