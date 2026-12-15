import { describe, expect, it } from "vitest";
import { isModerator } from "~/features/auth/roles";

describe("isModerator", () => {
  it.each(["moderator", "admin"])("accepts %s", (systemRole) => {
    expect(isModerator({ systemRole })).toBe(true);
  });

  it.each(["user", "", null])("refuses %s", (systemRole) => {
    expect(isModerator({ systemRole })).toBe(false);
  });

  it("refuses a missing user", () => {
    expect(isModerator(null)).toBe(false);
    expect(isModerator(undefined)).toBe(false);
  });
});
