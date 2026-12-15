import { computed } from "vue";
import { flushPromises } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { mockNuxtImport, mountSuspended } from "@nuxt/test-utils/runtime";
import ClientNavbar from "~/components/layout/ClientNavbar.vue";
import { buildAuthMock, makeSession, makeUser } from "~~/tests/helpers/mockUser";

const { userState, authMock } = vi.hoisted(() => ({
  userState: {
    current: { isLoggedIn: false, user: null, session: null } as Record<string, unknown>,
  },
  authMock: { current: null as ReturnType<typeof buildAuthMock> | null },
}));

mockNuxtImport("useUser", () => () => computed(() => userState.current));

mockNuxtImport("useNuxtApp", (original) => {
  return (...args: Parameters<typeof useNuxtApp>) => {
    const real = (original as typeof useNuxtApp)(...args);
    return new Proxy(real, {
      get(target, prop) {
        if (prop === "$auth") {
          return {
            get client() {
              return authMock.current!.client;
            },
            get session() {
              return authMock.current!.session;
            },
          };
        }
        return Reflect.get(target, prop);
      },
    });
  };
});

beforeEach(() => {
  authMock.current = buildAuthMock({ loggedIn: false });
  useToast().clear();
});

function signOut() {
  userState.current = { isLoggedIn: false, user: null, session: null };
}

describe("ClientNavbar (signed out)", () => {
  it("shows log in and sign up links", async () => {
    signOut();
    const wrapper = await mountSuspended(ClientNavbar);
    expect(wrapper.find('a[href="/submissions"]').exists()).toBe(false);
    expect(wrapper.find('a[href="/login"]').exists()).toBe(true);
    expect(wrapper.find('a[href="/signup"]').exists()).toBe(true);
  });
});

describe("ClientNavbar (signed in)", () => {
  async function openAccountMenu() {
    const user = makeUser();
    userState.current = { ...user, isLoggedIn: true, user, session: makeSession(user.id) };
    const wrapper = await mountSuspended(ClientNavbar, { attachTo: document.body });
    const trigger = wrapper.get('[aria-haspopup="menu"]');
    await trigger.trigger("keydown", { key: "Enter" });
    await flushPromises();
    return wrapper;
  }

  function lastMenuItem() {
    const items = document.body.querySelectorAll<HTMLElement>('[role="menuitem"]');
    return items[items.length - 1]!;
  }

  it("signs out and returns to the package list", async () => {
    authMock.current!.client.signOut.mockResolvedValue({ data: { success: true } });
    await useRouter().push("/submissions");
    const wrapper = await openAccountMenu();

    lastMenuItem().click();
    await flushPromises();

    expect(authMock.current!.client.signOut).toHaveBeenCalledOnce();
    await vi.waitFor(() => expect(useRouter().currentRoute.value.path).toBe("/packages"));
    wrapper.unmount();
  });
  it("stays on the page and shows an error toast when sign-out fails", async () => {
    authMock.current!.client.signOut.mockRejectedValue(new Error("network down"));
    await useRouter().push("/");
    const wrapper = await openAccountMenu();

    lastMenuItem().click();
    await flushPromises();

    expect(authMock.current!.client.signOut).toHaveBeenCalledOnce();
    expect(useRouter().currentRoute.value.path).toBe("/");
    expect(useToast().toasts.value.map((toast) => toast.color)).toEqual(["error"]);
    wrapper.unmount();
  });
});
