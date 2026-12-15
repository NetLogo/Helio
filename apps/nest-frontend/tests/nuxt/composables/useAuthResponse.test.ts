import { describe, expect, it } from "vitest";
import useAuthResponse from "~/composables/auth/useAuthResponse";

function thrownMessage(error: { code?: string; message?: string }): string {
  const { handleError } = useAuthResponse();
  try {
    handleError({ error });
  } catch (caught) {
    return (caught as Error).message;
  }
  throw new Error("handleError did not throw");
}

const mappedCodes = [
  "ACCOUNT_NOT_FOUND",
  "EMAIL_NOT_VERIFIED",
  "BANNED_USER",
  "PASSWORD_ALREADY_SET",
  "PASSWORD_TOO_LONG",
  "PASSWORD_TOO_SHORT",
  "INVALID_EMAIL_OR_PASSWORD",
];

describe("useAuthResponse", () => {
  it("is a no-op for falsy results", () => {
    const { handleError } = useAuthResponse();
    expect(() => handleError(undefined)).not.toThrow();
    expect(() => handleError(null)).not.toThrow();
    expect(() => handleError({})).not.toThrow();
    expect(() => handleError({ error: null })).not.toThrow();
  });

  it.each(mappedCodes)("replaces the backend message for %s", (code) => {
    const message = thrownMessage({ code, message: "backend wording" });

    expect(message).not.toBe("backend wording");
    expect(message).not.toBe("");
  });

  it("gives every mapped code a message of its own, except the two credential codes", () => {
    const messages = mappedCodes.map((code) => thrownMessage({ code }));

    expect(new Set(messages).size).toBe(mappedCodes.length);
  });

  it("collapses INVALID_PASSWORD and INVALID_EMAIL_OR_PASSWORD into the same message", () => {
    expect(thrownMessage({ code: "INVALID_PASSWORD" })).toBe(
      thrownMessage({ code: "INVALID_EMAIL_OR_PASSWORD" }),
    );
  });

  it("falls back to the error message for unknown codes", () => {
    expect(thrownMessage({ code: "SOMETHING_NEW", message: "Backend says no" })).toBe(
      "Backend says no",
    );
  });

  it("does not resolve inherited object keys as codes", () => {
    expect(thrownMessage({ code: "toString", message: "Backend says no" })).toBe("Backend says no");
  });

  it("uses one generic message when the message is missing or empty", () => {
    const generic = thrownMessage({ code: "MYSTERY" });

    expect(generic).not.toBe("");
    expect(thrownMessage({ code: "MYSTERY", message: "" })).toBe(generic);
    expect(thrownMessage({})).toBe(generic);
    expect(mappedCodes.map((code) => thrownMessage({ code }))).not.toContain(generic);
  });
});
