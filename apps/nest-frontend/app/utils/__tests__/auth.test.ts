import { describe, expect, it } from "vitest";
import {
  authRoutes,
  buildAuthLink,
  buildVerifyEmailLocation,
  getEmailVerificationCallbackUrl,
  getResetPasswordRedirectUrl,
  getSafeNextPath,
} from "~/utils/auth";

describe("getSafeNextPath", () => {
  it("accepts a normal absolute path", () => {
    expect(getSafeNextPath("/foo/bar")).toBe("/foo/bar");
  });

  it("rejects protocol-relative URLs starting with //", () => {
    expect(getSafeNextPath("//evil.com/path")).toBe(authRoutes.packages);
  });

  it("rejects a backslash after the leading slash", () => {
    expect(getSafeNextPath("/\\evil.com")).toBe(authRoutes.packages);
  });

  it("rejects non-string inputs", () => {
    expect(getSafeNextPath(undefined)).toBe(authRoutes.packages);
    expect(getSafeNextPath(null)).toBe(authRoutes.packages);
    expect(getSafeNextPath(123)).toBe(authRoutes.packages);
  });

  it("rejects strings that don't start with /", () => {
    expect(getSafeNextPath("foo")).toBe(authRoutes.packages);
    expect(getSafeNextPath("https://evil.com")).toBe(authRoutes.packages);
  });

  it("keeps the root, the query and the fragment of a safe path", () => {
    expect(getSafeNextPath("/")).toBe("/");
    expect(getSafeNextPath("/path?x=1#h")).toBe("/path?x=1#h");
  });

  it("falls back for an empty string", () => {
    expect(getSafeNextPath("")).toBe(authRoutes.packages);
  });

  it("uses a custom fallback when provided", () => {
    expect(getSafeNextPath(null, "/custom-fallback")).toBe("/custom-fallback");
  });
});

describe("getEmailVerificationCallbackUrl", () => {
  it("appends verified=1 and a valid next param", () => {
    const url = new URL(getEmailVerificationCallbackUrl("http://app.test", "/packages/abc"));
    expect(url.origin).toBe("http://app.test");
    expect(url.pathname).toBe(authRoutes.login);
    expect(url.searchParams.get("verified")).toBe("1");
    expect(url.searchParams.get("next")).toBe("/packages/abc");
  });

  it("omits next when the path is unsafe", () => {
    const url = new URL(getEmailVerificationCallbackUrl("http://app.test", "//evil.com"));
    expect(url.searchParams.get("verified")).toBe("1");
    expect(url.searchParams.get("next")).toBeNull();
  });

  it("omits next when not provided", () => {
    const url = new URL(getEmailVerificationCallbackUrl("http://app.test"));
    expect(url.searchParams.get("verified")).toBe("1");
    expect(url.searchParams.get("next")).toBeNull();
  });
});

describe("getResetPasswordRedirectUrl", () => {
  it("returns the absolute reset-password URL", () => {
    const url = new URL(getResetPasswordRedirectUrl("http://app.test"));
    expect(url.origin).toBe("http://app.test");
    expect(url.pathname).toBe(authRoutes.resetPassword);
  });
});

describe("buildAuthLink", () => {
  it("carries a safe next path to the auth page", () => {
    expect(buildAuthLink(authRoutes.signup, "/submit")).toEqual({
      path: authRoutes.signup,
      query: { next: "/submit" },
    });
  });

  it.each([undefined, "//evil.com", "/\\evil.com", "submit"])("drops an unsafe next %s", (next) => {
    expect(buildAuthLink(authRoutes.login, next)).toBe(authRoutes.login);
  });
});

describe("buildVerifyEmailLocation", () => {
  it("carries the email and a safe next path", () => {
    expect(buildVerifyEmailLocation("a@b.com", "/submit")).toEqual({
      path: authRoutes.verifyEmail,
      query: { email: "a@b.com", next: "/submit" },
    });
  });

  it("marks the location as sent only when asked to", () => {
    const sent = buildVerifyEmailLocation("a@b.com", undefined, { sent: true });
    const notSent = buildVerifyEmailLocation("a@b.com", undefined);

    expect(sent.query.sent).toBe("1");
    expect(notSent.query).not.toHaveProperty("sent");
  });

  it.each(["//evil.com", "/\\evil.com", "submit", undefined])("drops the unsafe next %s", (next) => {
    expect(buildVerifyEmailLocation("a@b.com", next).query).toEqual({ email: "a@b.com" });
  });
});
