import { describe, expect, it } from "vitest";
import { sanitizeUrl } from "~/utils/sanitize";

describe("sanitizeUrl", () => {
  it("returns an empty string for non-string input", () => {
    expect(sanitizeUrl(undefined)).toBe("");
    expect(sanitizeUrl(null)).toBe("");
    expect(sanitizeUrl(42)).toBe("");
  });

  it("returns an empty string for blank input", () => {
    expect(sanitizeUrl("")).toBe("");
    expect(sanitizeUrl("   ")).toBe("");
  });

  it("returns relative URLs unchanged (trimmed)", () => {
    expect(sanitizeUrl("/foo/bar")).toBe("/foo/bar");
    expect(sanitizeUrl("  foo/bar  ")).toBe("foo/bar");
  });

  it("allows safe protocols (http, https, mailto, tel)", () => {
    expect(sanitizeUrl("https://example.com/a?b=1")).toBe("https://example.com/a?b=1");
    expect(sanitizeUrl("mailto:a@b.com")).toBe("mailto:a@b.com");
    expect(sanitizeUrl("tel:+15551234")).toBe("tel:+15551234");
  });

  it("normalises a bare host by adding the trailing slash", () => {
    expect(sanitizeUrl("http://a.com")).toBe("http://a.com/");
  });

  it("rejects unsafe protocols", () => {
    expect(sanitizeUrl("javascript:alert(1)")).toBe("");
    expect(sanitizeUrl("data:text/html,<script>")).toBe("");
    expect(sanitizeUrl("file:///etc/passwd")).toBe("");
    expect(sanitizeUrl("java\tscript:alert(1)")).toBe("");
    expect(sanitizeUrl("java\nscript:alert(1)")).toBe("");
  });

  it.each(["\u0001javascript:alert(1)", "\u001f javascript:alert(1)", "\u0000data:text/html,x"])(
    "rejects an unsafe scheme behind a leading control character in %j",
    (input) => {
      expect(sanitizeUrl(input)).toBe("");
    },
  );

  it("strips control characters the URL parser ignores at either end", () => {
    expect(sanitizeUrl("\u0001https://example.com/a\u0002")).toBe("https://example.com/a");
  });

  it.each(["JavaScript:alert(1)", "JAVASCRIPT:alert(1)", "vbscript:msgbox(1)", "foo:bar"])(
    "rejects the scheme in %s whatever its case",
    (input) => {
      expect(sanitizeUrl(input)).toBe("");
    },
  );

  it("rejects protocol relative URLs that would point at another host", () => {
    expect(sanitizeUrl("//evil.com/path")).toBe("");
    expect(sanitizeUrl("\\\\evil.com/path")).toBe("");
    expect(sanitizeUrl("/\t/evil.com/path")).toBe("");
  });
});
