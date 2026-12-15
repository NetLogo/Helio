import { mockNuxtImport } from "@nuxt/test-utils/runtime";
import { beforeEach, describe, expect, it, vi } from "vitest";
import useAuthActions from "~/composables/auth/useAuthActions";
import { buildAuthMock } from "~~/tests/helpers/mockUser";

const { authMock } = vi.hoisted(() => ({
  authMock: { current: null as ReturnType<typeof buildAuthMock> | null },
}));

mockNuxtImport("useNuxtApp", (original) => {
  return (...args: Parameters<typeof useNuxtApp>) => {
    const real = (original as typeof useNuxtApp)(...args);
    return new Proxy(real, {
      get(target, prop) {
        if (prop === "$auth") {
          return {
            get client() {
              return authMock.current?.client ?? ({} as ReturnType<typeof buildAuthMock>["client"]);
            },
            get session() {
              return authMock.current?.session ?? { value: null };
            },
          };
        }
        return Reflect.get(target, prop);
      },
    });
  };
});

let appOrigin: string;

function parseCallback(url: string) {
  const parsed = new URL(url);
  return {
    origin: parsed.origin,
    path: parsed.pathname,
    verified: parsed.searchParams.get("verified"),
    next: parsed.searchParams.get("next"),
  };
}

beforeEach(() => {
  authMock.current = buildAuthMock({ loggedIn: false });
  appOrigin = new URL(useRuntimeConfig().public.appUrl as string).origin;
});

describe("useAuthActions", () => {
  it("signInWithEmail forwards credentials and sends the verification callback to the login page", async () => {
    const actions = useAuthActions();
    await actions.signInWithEmail({ email: "a@b.com", password: "pw", rememberMe: false, next: "/profile" });

    const [payload] = authMock.current!.client.signIn.email.mock.calls[0]!;
    expect(payload).toMatchObject({ email: "a@b.com", password: "pw", rememberMe: false });
    expect(payload).not.toHaveProperty("next");
    expect(parseCallback(payload.callbackURL)).toEqual({
      origin: appOrigin,
      path: "/login",
      verified: "1",
      next: "/profile",
    });
  });

  it.each(["//evil.com", "/\\evil.com", "https://evil.com", undefined])(
    "signInWithEmail drops the unsafe next %s from the callback",
    async (next) => {
      await useAuthActions().signInWithEmail({ email: "a@b.com", password: "pw", next });

      const [payload] = authMock.current!.client.signIn.email.mock.calls[0]!;
      expect(parseCallback(payload.callbackURL).next).toBeNull();
    },
  );

  it("signUpWithEmail forwards the account fields and keeps next only inside the callback", async () => {
    await useAuthActions().signUpWithEmail({
      email: "a@b.com",
      name: "Ada",
      password: "pw",
      next: "/welcome",
    });

    const [payload] = authMock.current!.client.signUp.email.mock.calls[0]!;
    expect(payload).toMatchObject({ email: "a@b.com", name: "Ada", password: "pw" });
    expect(payload).not.toHaveProperty("next");
    expect(parseCallback(payload.callbackURL)).toEqual({
      origin: appOrigin,
      path: "/login",
      verified: "1",
      next: "/welcome",
    });
  });

  it("sendVerificationEmail forwards the email and a login callback carrying next", async () => {
    await useAuthActions().sendVerificationEmail({ email: "a@b.com", next: "/done" });

    const [payload] = authMock.current!.client.sendVerificationEmail.mock.calls[0]!;
    expect(payload.email).toBe("a@b.com");
    expect(parseCallback(payload.callbackURL)).toEqual({
      origin: appOrigin,
      path: "/login",
      verified: "1",
      next: "/done",
    });
  });

  it("requestPasswordReset redirects to the reset-password page of this app", async () => {
    await useAuthActions().requestPasswordReset({ email: "a@b.com" });

    const [payload] = authMock.current!.client.requestPasswordReset.mock.calls[0]!;
    const redirect = new URL(payload.redirectTo);
    expect(payload.email).toBe("a@b.com");
    expect(redirect.origin).toBe(appOrigin);
    expect(redirect.pathname).toBe("/reset-password");
  });

  it("resetPassword forwards the token and the new password", async () => {
    await useAuthActions().resetPassword({ token: "tok-1", newPassword: "N3w-pass!" });

    expect(authMock.current!.client.resetPassword).toHaveBeenCalledWith({
      token: "tok-1",
      newPassword: "N3w-pass!",
    });
  });

  describe("signOut", () => {
    function listToastColors() {
      return useToast().toasts.value.map((toast) => toast.color);
    }

    beforeEach(() => {
      useToast().clear();
    });

    it("returns true without a toast when the client resolves without an error", async () => {
      authMock.current!.client.signOut.mockResolvedValue({ data: { success: true } });

      await expect(useAuthActions().signOut()).resolves.toBe(true);
      expect(listToastColors()).toEqual([]);
    });

    it("returns false with one error toast when the client resolves with an error", async () => {
      authMock.current!.client.signOut.mockResolvedValue({ error: { code: "UNKNOWN" } });

      await expect(useAuthActions().signOut()).resolves.toBe(false);
      expect(listToastColors()).toEqual(["error"]);
    });

    it("returns false with one error toast when the client rejects", async () => {
      authMock.current!.client.signOut.mockRejectedValue(new Error("network down"));

      await expect(useAuthActions().signOut()).resolves.toBe(false);
      expect(listToastColors()).toEqual(["error"]);
    });
  });

  it("returns the client result so callers can inspect the error", async () => {
    const result = { error: { code: "INVALID_PASSWORD" } };
    authMock.current!.client.signIn.email.mockResolvedValue(result);

    await expect(
      useAuthActions().signInWithEmail({ email: "a@b.com", password: "pw" }),
    ).resolves.toBe(result);
  });
});
