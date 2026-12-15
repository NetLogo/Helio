import { mockNuxtImport } from "@nuxt/test-utils/runtime";
import { describe, expect, it, vi } from "vitest";
import useUser, { isLoggedIn } from "~/composables/user/useUser";
import { buildAuthMock, makeSession, makeUser } from "~~/tests/helpers/mockUser";

const { authMock } = vi.hoisted(() => ({
  authMock: { current: null as ReturnType<typeof buildAuthMock> | null },
}));

mockNuxtImport("useNuxtApp", (original) => {
  return (...args: Parameters<typeof useNuxtApp>) => {
    const real = (original as typeof useNuxtApp)(...args);
    return new Proxy(real, {
      get(target, prop) {
        if (prop === "$auth") return { session: authMock.current!.session };
        return Reflect.get(target, prop);
      },
    });
  };
});

describe("useUser", () => {
  it("reports a signed out visitor with no user and no session", () => {
    authMock.current = buildAuthMock({ loggedIn: false });

    const viewer = useUser();

    expect(viewer.value).toEqual({ session: null, isLoggedIn: false, user: null });
    expect(isLoggedIn(viewer.value)).toBe(false);
  });

  it("spreads the user fields and exposes the session of a signed in visitor", () => {
    authMock.current = buildAuthMock({ loggedIn: true, user: { name: "Grace Hopper", systemRole: "moderator" } });

    const viewer = useUser();

    expect(viewer.value).toMatchObject({
      isLoggedIn: true,
      name: "Grace Hopper",
      systemRole: "moderator",
      user: { name: "Grace Hopper", systemRole: "moderator" },
      session: { id: makeSession().id },
    });
    expect(isLoggedIn(viewer.value)).toBe(true);
  });

  it("follows the session when the visitor signs in and out", () => {
    authMock.current = buildAuthMock({ loggedIn: false });
    const viewer = useUser();
    expect(viewer.value.isLoggedIn).toBe(false);

    authMock.current.session.data.value = { user: makeUser({ id: "user-9" }), session: makeSession("user-9") };
    expect(viewer.value.user?.id).toBe("user-9");

    authMock.current.session.data.value = null;
    expect(viewer.value).toEqual({ session: null, isLoggedIn: false, user: null });
  });
});
