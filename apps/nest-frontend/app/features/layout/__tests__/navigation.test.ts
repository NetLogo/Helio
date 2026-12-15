import { describe, expect, it } from "vitest";
import {
  arePathnamesCongruent,
  listAccountMenuLinks,
  listNavigationLinks,
} from "~/features/layout/navigation";
import { makeUser } from "~~/tests/helpers/mockUser";

describe("listNavigationLinks", () => {
  it("lists the packages and submit links", () => {
    expect(listNavigationLinks("/").map((link) => link.href)).toEqual(["/packages", "/submit"]);
  });

  it("marks only the link of the current page active", () => {
    expect(listNavigationLinks("/submit").map(({ href, active }) => ({ href, active }))).toEqual([
      { href: "/packages", active: false },
      { href: "/submit", active: true },
    ]);
  });

  it("keeps my submissions out of the header links", () => {
    expect(listNavigationLinks("/submissions").map((link) => link.href)).not.toContain("/submissions");
  });
});

describe("listAccountMenuLinks", () => {
  it("gives a signed out visitor no account links", () => {
    expect(listAccountMenuLinks(null)).toEqual([]);
  });

  it("gives an author my submissions only", () => {
    expect(listAccountMenuLinks(makeUser({ systemRole: "user" })).map((link) => link.href)).toEqual([
      "/submissions",
    ]);
  });

  it.each(["moderator", "admin"] as const)("adds moderation for a %s", (systemRole) => {
    expect(listAccountMenuLinks(makeUser({ systemRole })).map((link) => link.href)).toEqual([
      "/submissions",
      "/moderation",
    ]);
  });
});

describe("arePathnamesCongruent", () => {
  it.each([
    ["/packages", "/packages/"],
    ["/packages", "packages"],
    ["/packages/gis", "/packages/gis#about"],
    ["//packages//gis", "/packages/gis"],
  ])("matches %s with %s", (current, candidate) => {
    expect(arePathnamesCongruent(current, candidate)).toBe(true);
  });

  it.each([
    ["/packages", "/packages/gis"],
    ["/submit", "/submissions"],
  ])("tells %s from %s", (current, candidate) => {
    expect(arePathnamesCongruent(current, candidate)).toBe(false);
  });
});
