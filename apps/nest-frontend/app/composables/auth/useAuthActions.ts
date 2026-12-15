import { authLiterals } from "~/features/auth/literals";
import { getEmailVerificationCallbackUrl, getResetPasswordRedirectUrl } from "~/utils/auth";

interface SignInWithEmailInput {
  email: string;
  password: string;
  rememberMe?: boolean;
  next?: unknown;
}

interface SignUpWithEmailInput {
  email: string;
  name: string;
  password: string;
  next?: unknown;
}

interface SendVerificationEmailInput {
  email: string;
  next?: unknown;
}

interface RequestPasswordResetInput {
  email: string;
}

interface ResetPasswordInput {
  token: string;
  newPassword: string;
}

export default function useAuthActions() {
  const auth = useNuxtApp().$auth;
  const appUrl = useRuntimeConfig().public.appUrl;
  const { handleError } = useAuthResponse();

  function signInWithEmail({ next, ...input }: SignInWithEmailInput) {
    return auth.client.signIn.email({
      ...input,

      callbackURL: getEmailVerificationCallbackUrl(appUrl, next),
    });
  }

  function signUpWithEmail({ next, email, name, password }: SignUpWithEmailInput) {
    return auth.client.signUp.email({
      email,
      name,
      password,
      callbackURL: getEmailVerificationCallbackUrl(appUrl, next),
    });
  }

  function sendVerificationEmail({ email, next }: SendVerificationEmailInput) {
    return auth.client.sendVerificationEmail({
      email,
      callbackURL: getEmailVerificationCallbackUrl(appUrl, next),
    });
  }

  function requestPasswordReset({ email }: RequestPasswordResetInput) {
    return auth.client.requestPasswordReset({
      email,
      redirectTo: getResetPasswordRedirectUrl(appUrl),
    });
  }

  function resetPassword({ token, newPassword }: ResetPasswordInput) {
    return auth.client.resetPassword({
      token,
      newPassword,
    });
  }

  async function signOut(): Promise<boolean> {
    try {
      handleError(await auth.client.signOut());
      return true;
    } catch (error) {
      showActionFailedToast(
        authLiterals.signOutFailed,
        error instanceof Error ? error.message : undefined,
      );
      return false;
    }
  }

  return {
    signInWithEmail,
    signUpWithEmail,
    sendVerificationEmail,
    requestPasswordReset,
    resetPassword,
    signOut,
  };
}
