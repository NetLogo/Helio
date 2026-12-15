import { describe, expect, it } from "vitest";
import {
  emailOnlyValidator,
  emailValidator,
  logInValidator,
  miniPasswordValidator,
  nameValidator,
  passwordValidator,
  resetPasswordValidator,
  signUpValidator,
} from "~/features/auth/validators";
import { listIssues } from "~~/tests/helpers/zodIssues";

describe("nameValidator", () => {
  it("rejects a single character with the minimum of 2", () => {
    expect(listIssues(nameValidator, "a")).toEqual([
      expect.objectContaining({ code: "too_small", minimum: 2, path: [] }),
    ]);
  });

  it("accepts exactly 2 characters", () => {
    expect(nameValidator.safeParse("ab").success).toBe(true);
  });

  it("accepts exactly 50 characters", () => {
    expect(nameValidator.safeParse("a".repeat(50)).success).toBe(true);
  });

  it("rejects 51 characters with the maximum of 50", () => {
    expect(listIssues(nameValidator, "a".repeat(51))).toEqual([
      expect.objectContaining({ code: "too_big", maximum: 50, path: [] }),
    ]);
  });

  it("rejects a non-string as a type error, not a length error", () => {
    expect(listIssues(nameValidator, undefined)).toEqual([
      expect.objectContaining({ code: "invalid_type", expected: "string" }),
    ]);
  });
});

describe("emailValidator", () => {
  it("accepts a valid email", () => {
    expect(emailValidator.safeParse("user@example.com").success).toBe(true);
  });

  it("rejects an email missing '@' as a malformed email", () => {
    expect(listIssues(emailValidator, "userexample.com")).toEqual([
      expect.objectContaining({ code: "invalid_format", format: "email" }),
    ]);
  });
});

describe("miniPasswordValidator", () => {
  it("rejects a 7-character string with the minimum of 8", () => {
    expect(listIssues(miniPasswordValidator, "abcdefg")).toEqual([
      expect.objectContaining({ code: "too_small", minimum: 8 }),
    ]);
  });

  it("accepts exactly 8 characters", () => {
    expect(miniPasswordValidator.safeParse("abcdefgh").success).toBe(true);
  });

  it("accepts exactly 128 characters", () => {
    expect(miniPasswordValidator.safeParse("a".repeat(128)).success).toBe(true);
  });

  it("rejects 129 characters with the maximum of 128", () => {
    expect(listIssues(miniPasswordValidator, "a".repeat(129))).toEqual([
      expect.objectContaining({ code: "too_big", maximum: 128 }),
    ]);
  });

  it("rejects a missing value as a type error", () => {
    expect(listIssues(miniPasswordValidator, undefined)).toEqual([
      expect.objectContaining({ code: "invalid_type", expected: "string" }),
    ]);
  });
});

describe("passwordValidator", () => {
  const missingOneRule = {
    letter: "12345678!",
    number: "abcdefgh!",
    specialCharacter: "abc12345",
    noSpaces: "abcd 123!",
  };

  it.each(Object.entries(missingOneRule))("breaks only the %s rule", (_rule, password) => {
    const issues = listIssues(passwordValidator, password);

    expect(issues).toEqual([expect.objectContaining({ code: "invalid_format", format: "regex" })]);
  });

  it("tells the four complexity rules apart by their pattern", () => {
    const patterns = Object.values(missingOneRule).map(
      (password) => listIssues(passwordValidator, password)[0]!.pattern,
    );

    expect(new Set(patterns).size).toBe(4);
  });

  it("reports one issue per broken complexity rule", () => {
    const patterns = listIssues(passwordValidator, "abcdefgh").map((issue) => issue.pattern);

    expect(patterns).toEqual([
      listIssues(passwordValidator, missingOneRule.number)[0]!.pattern,
      listIssues(passwordValidator, missingOneRule.specialCharacter)[0]!.pattern,
    ]);
  });

  it("reports the length rule and the complexity rules together", () => {
    const codes = listIssues(passwordValidator, "ab").map((issue) => issue.code);

    expect(codes).toContain("too_small");
    expect(codes).toContain("invalid_format");
  });

  it("accepts a password meeting all four requirements", () => {
    expect(passwordValidator.safeParse("Abc123!@").success).toBe(true);
  });
});

describe("logInValidator", () => {
  it("accepts a valid email/password pair", () => {
    expect(
      logInValidator.safeParse({ email: "user@example.com", password: "abcdefgh" }).success,
    ).toBe(true);
  });

  it("accepts rememberMe as a boolean", () => {
    expect(
      logInValidator.safeParse({ email: "user@example.com", password: "abcdefgh", rememberMe: true })
        .success,
    ).toBe(true);
  });

  it("rejects a missing email as a type error on email only", () => {
    expect(listIssues(logInValidator, { password: "abcdefgh" })).toEqual([
      expect.objectContaining({ code: "invalid_type", path: ["email"] }),
    ]);
  });

  it("rejects a missing password as a type error on password only", () => {
    expect(listIssues(logInValidator, { email: "user@example.com" })).toEqual([
      expect.objectContaining({ code: "invalid_type", path: ["password"] }),
    ]);
  });

  it("does not apply the complexity rules to an existing password", () => {
    expect(
      logInValidator.safeParse({ email: "user@example.com", password: "alllowercase" }).success,
    ).toBe(true);
  });
});

describe("emailOnlyValidator", () => {
  it("accepts a valid email", () => {
    expect(emailOnlyValidator.safeParse({ email: "user@example.com" }).success).toBe(true);
  });

  it("rejects a malformed email as a format error on email", () => {
    expect(listIssues(emailOnlyValidator, { email: "not-an-email" })).toEqual([
      expect.objectContaining({ code: "invalid_format", format: "email", path: ["email"] }),
    ]);
  });
});

describe("resetPasswordValidator", () => {
  it("accepts when passwords match", () => {
    expect(
      resetPasswordValidator.safeParse({ password: "Abc123!@", confirmPassword: "Abc123!@" }).success,
    ).toBe(true);
  });

  it("rejects a mismatch as a custom issue on confirmPassword", () => {
    expect(
      listIssues(resetPasswordValidator, { password: "Abc123!@", confirmPassword: "Different1!" }),
    ).toEqual([expect.objectContaining({ code: "custom", path: ["confirmPassword"] })]);
  });

  it("rejects a weak password on password only", () => {
    const issues = listIssues(resetPasswordValidator, {
      password: "12345678!",
      confirmPassword: "12345678!",
    });

    expect(issues).toEqual([
      expect.objectContaining({ code: "invalid_format", format: "regex", path: ["password"] }),
    ]);
  });
});

describe("signUpValidator", () => {
  const validBase = {
    name: "Alice",
    email: "alice@example.com",
    password: "Abc123!@",
    confirmPassword: "Abc123!@",
  };

  it("accepts a fully valid signup payload", () => {
    expect(signUpValidator.safeParse(validBase).success).toBe(true);
  });

  it("rejects a password equal to the email as a custom issue on password", () => {
    const shared = "a1@example.com";

    expect(
      listIssues(signUpValidator, { ...validBase, email: shared, password: shared, confirmPassword: shared }),
    ).toEqual([expect.objectContaining({ code: "custom", path: ["password"] })]);
  });

  it("rejects a password equal to the name as a custom issue on password", () => {
    expect(listIssues(signUpValidator, { ...validBase, name: "Abc123!@" })).toEqual([
      expect.objectContaining({ code: "custom", path: ["password"] }),
    ]);
  });

  it("rejects a mismatch as a custom issue on confirmPassword", () => {
    expect(listIssues(signUpValidator, { ...validBase, confirmPassword: "Different1!" })).toEqual([
      expect.objectContaining({ code: "custom", path: ["confirmPassword"] }),
    ]);
  });
});
