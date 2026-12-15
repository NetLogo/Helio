import { flushPromises } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { mockNuxtImport, mountSuspended } from "@nuxt/test-utils/runtime";
import SignupPage from "~/pages/(auth)/signup.vue";
import { withAuthMock } from "~~/tests/helpers/authApp";
import { buildAuthMock, type AuthMock } from "~~/tests/helpers/mockUser";

const { authMock } = vi.hoisted(() => ({ authMock: { current: null as AuthMock | null } }));

mockNuxtImport("useNuxtApp", (original) => {
  return (...args: Parameters<typeof useNuxtApp>) =>
    withAuthMock((original as typeof useNuxtApp)(...args), authMock.current);
});

type Wrapper = Awaited<ReturnType<typeof mountSuspended>>;

const password = "Strongpass1!";

function signUp() {
  return authMock.current!.client.signUp.email;
}

async function fillAndSubmit(wrapper: Wrapper, overrides: Record<string, string> = {}) {
  const values = {
    name: "Priya Rao",
    email: "priya@example.com",
    password,
    confirmPassword: password,
    ...overrides,
  };
  for (const [name, value] of Object.entries(values)) {
    await wrapper.get(`input[name="${name}"]`).setValue(value);
  }
  await wrapper.get("form").trigger("submit");
  await flushPromises();
}

beforeEach(async () => {
  authMock.current = buildAuthMock({ loggedIn: false });
  signUp().mockResolvedValue({ data: {}, error: null });
  useToast().clear();
  await useRouter().push("/packages");
});

describe("signup page", { timeout: 30_000 }, () => {
  it("sends a new account to verify its email with the address and the sent flag", async () => {
    const wrapper = await mountSuspended(SignupPage, { route: "/signup" });

    await fillAndSubmit(wrapper);

    await vi.waitFor(() => expect(useRouter().currentRoute.value.path).toBe("/verify-email"));
    expect(useRouter().currentRoute.value.query).toEqual({
      email: "priya@example.com",
      sent: "1",
    });
    expect(signUp()).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Priya Rao", email: "priya@example.com", password }),
    );
  });

  it("carries a safe next path through the callback and the verify page", async () => {
    const wrapper = await mountSuspended(SignupPage, { route: "/signup?next=/submit" });

    await fillAndSubmit(wrapper);

    await vi.waitFor(() => expect(useRouter().currentRoute.value.path).toBe("/verify-email"));
    expect(useRouter().currentRoute.value.query.next).toBe("/submit");
    const { callbackURL } = signUp().mock.calls[0]![0];
    expect(new URL(callbackURL).searchParams.get("next")).toBe("/submit");
  });

  it("drops an unsafe next path", async () => {
    const wrapper = await mountSuspended(SignupPage, {
      route: { path: "/signup", query: { next: "//evil.example" } },
    });

    await fillAndSubmit(wrapper);

    await vi.waitFor(() => expect(useRouter().currentRoute.value.path).toBe("/verify-email"));
    expect(useRouter().currentRoute.value.query.next).toBeUndefined();
    const { callbackURL } = signUp().mock.calls[0]![0];
    expect(new URL(callbackURL).searchParams.has("next")).toBe(false);
  });

  it("shows an error toast and stays on the page when the sign up is refused", async () => {
    signUp().mockResolvedValue({ data: null, error: { message: "Email already in use" } });
    const wrapper = await mountSuspended(SignupPage, { route: "/signup" });

    await fillAndSubmit(wrapper);

    expect(useToast().toasts.value.map((toast) => toast.color)).toEqual(["error"]);
    expect(useRouter().currentRoute.value.path).toBe("/signup");
  });

  it("does not call the API when the passwords differ", async () => {
    const wrapper = await mountSuspended(SignupPage, { route: "/signup" });

    await fillAndSubmit(wrapper, { confirmPassword: `${password}x` });

    expect(signUp()).not.toHaveBeenCalled();
    expect(useRouter().currentRoute.value.path).toBe("/signup");
  });

  it("does not call the API when the password equals the email", async () => {
    const wrapper = await mountSuspended(SignupPage, { route: "/signup" });

    await fillAndSubmit(wrapper, {
      email: "pass1!@example.com",
      password: "pass1!@example.com",
      confirmPassword: "pass1!@example.com",
    });

    expect(signUp()).not.toHaveBeenCalled();
  });

  it("links to login keeping a safe next path", async () => {
    const wrapper = await mountSuspended(SignupPage, { route: "/signup?next=/submit" });

    expect(wrapper.find('a[href="/login?next=/submit"]').exists()).toBe(true);
  });
});
