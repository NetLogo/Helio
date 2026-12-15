import authCodes from "~/features/auth/auth-codes.json";

export const authRoutes = Object.freeze({
  login: "/login",
  signup: "/signup",
  packages: "/packages",
  resetPassword: "/reset-password",
  verifyEmail: "/verify-email",
});

function normalizeNextPath(next: unknown) {
  if (typeof next !== "string" || !/^\/(?![/\\])/.test(next)) {
    return null;
  }

  return next;
}

function buildAbsoluteAuthUrl(
  appUrl: string,
  path: string,
  query?: Record<string, string | null | undefined>,
) {
  const url = new URL(path, appUrl);

  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value) {
        url.searchParams.set(key, value);
      }
    }
  }

  return url.toString();
}

export function getSafeNextPath(next: unknown, fallback: string = authRoutes.packages) {
  return normalizeNextPath(next) ?? fallback;
}

export function buildAuthLink(path: string, next: unknown) {
  const safeNext = normalizeNextPath(next);
  return safeNext ? { path, query: { next: safeNext } } : path;
}

export function buildVerifyEmailLocation(
  email: string,
  next: unknown,
  options?: { sent?: boolean },
) {
  const safeNext = normalizeNextPath(next);
  return {
    path: authRoutes.verifyEmail,
    query: {
      email,
      ...(options?.sent && { sent: authCodes.queryFlagOn }),
      ...(safeNext && { next: safeNext }),
    },
  };
}

export function redirectExpiredSession(next: string) {
  useNuxtApp().$auth.session.data.value = null;
  return navigateTo({ path: authRoutes.login, query: { next } });
}

export function getEmailVerificationCallbackUrl(appUrl: string, next?: unknown) {
  return buildAbsoluteAuthUrl(appUrl, authRoutes.login, {
    verified: authCodes.queryFlagOn,
    next: normalizeNextPath(next),
  });
}

export function getResetPasswordRedirectUrl(appUrl: string) {
  return buildAbsoluteAuthUrl(appUrl, authRoutes.resetPassword);
}
