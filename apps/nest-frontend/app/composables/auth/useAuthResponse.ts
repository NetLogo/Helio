import type { NuxtApp } from "#app";
import { authLiterals } from "~/features/auth/literals";

type AuthErrorCode = keyof NuxtApp["$auth"]["client"]["$ERROR_CODES"];

const messages = authLiterals.responseErrors;

const messageByCode: Partial<Record<AuthErrorCode, string>> = {
  ACCOUNT_NOT_FOUND: messages.accountNotFound,
  EMAIL_NOT_VERIFIED: messages.emailNotVerified,
  BANNED_USER: messages.bannedUser,
  PASSWORD_ALREADY_SET: messages.passwordAlreadySet,
  PASSWORD_TOO_LONG: messages.passwordTooLong,
  PASSWORD_TOO_SHORT: messages.passwordTooShort,
  INVALID_EMAIL_OR_PASSWORD: messages.invalidCredentials,
  INVALID_PASSWORD: messages.invalidCredentials,
};

function isKnownCode(code: string): code is AuthErrorCode {
  return Object.hasOwn(messageByCode, code);
}

export default function useAuthResponse() {
  function handleError(
    result: { error?: { message?: string; code?: string } | null } | undefined | null,
  ) {
    const error = result?.error;
    if (!error) return;
    const mapped = error.code && isKnownCode(error.code) ? messageByCode[error.code] : undefined;
    throw new Error(mapped ?? (error.message || messages.unexpected));
  }

  return { handleError };
}
