import { describe, expect, it } from "vitest";
import { buildSubmissionPath } from "~/features/submissions/paths";

describe("submission paths", () => {
  it("encodes a slash and a space in the id", () => {
    expect(buildSubmissionPath("a/b c")).toBe("/submissions/a%2Fb%20c");
  });
});
