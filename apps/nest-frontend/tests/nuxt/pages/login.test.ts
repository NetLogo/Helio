import { flushPromises } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { mockNuxtImport, mountSuspended } from "@nuxt/test-utils/runtime";
import LoginPage from "~/pages/(auth)/login.vue";
import { withAuthMock } from "~~/tests/helpers/authApp";
import { buildAuthMock, type AuthMock } from "~~/tests/helpers/mockUser";

const { authMock } = vi.hoisted(() => ({ authMock: { current: null as AuthMock | null } }));

mockNuxtImport("useNuxtApp", (original) => {
  return (...args: Parameters<typeof useNuxtApp>) =>
    withAuthMock((original as typeof useNuxtApp)(...args), authMock.current);
});

type Wrapper = Awaited<ReturnType<typeof mountSuspended>>;

function signIn() {
  return authMock.current!.client.signIn.email;
}

function listToasts() {
  return useToast().toasts.value.map((toast) => ({ color: toast.color, icon: toast.icon }));
}

async function submitCredentials(wrapper: Wrapper) {
  await wrapper.get('input[name="email"]').setValue("priya@example.com");
  await wrapper.get('input[name="password"]').setValue("a-long-password-1!");
  await wrapper.get("form").trigger("submit");
  await vi.waitFor(() => expect(signIn()).toHaveBeenCalled());
  await flushPromises();
}

beforeEach(async () => {
  authMock.current = buildAuthMock({ loggedIn: false });
  signIn().mockResolvedValue({ data: {}, error: null });
  useToast().clear();
  await useRouter().push("/packages");
});

describe("login page", { timeout: 30_000 }, () => {
  describe("next path", () => {
    it("explains why an account is needed when sent from the submit page", async () => {
      const wrapper = await mountSuspended(LoginPage, { route: "/login?next=/submit" });

      expect(wrapper.get('[data-testid="login-heading"]').attributes("data-variant")).toBe(
        "submit",
      );
      expect(wrapper.find('[data-testid="login-submit-reason"]').exists()).toBe(true);
      expect(wrapper.find('a[href="/signup?next=/submit"]').exists()).toBe(true);
    });

    it("keeps the default heading for any other next path", async () => {
      const wrapper = await mountSuspended(LoginPage, { route: "/login?next=/submissions" });

      expect(wrapper.get('[data-testid="login-heading"]').attributes("data-variant")).toBe(
        "default",
      );
      expect(wrapper.find('[data-testid="login-submit-reason"]').exists()).toBe(false);
    });

    it.each(["//evil.example/submit", "/\\evil.example"])(
      "ignores the unsafe next path %s",
      async (next) => {
        const wrapper = await mountSuspended(LoginPage, {
          route: { path: "/login", query: { next } },
        });

        expect(wrapper.get('[data-testid="login-heading"]').attributes("data-variant")).toBe(
          "default",
        );
        expect(wrapper.find('a[href="/signup"]').exists()).toBe(true);
      },
    );
  });

  describe("signing in", () => {
    it("sends the user to the next path after a successful sign in", async () => {
      const wrapper = await mountSuspended(LoginPage, {
        route: "/login?next=%2Fpackages%3Fpage%3D2",
      });

      await submitCredentials(wrapper);

      expect(useRouter().currentRoute.value.fullPath).toBe("/packages?page=2");
    });

    it("sends the user to the package list when the next path is unsafe", async () => {
      const wrapper = await mountSuspended(LoginPage, {
        route: { path: "/login", query: { next: "//evil.example" } },
      });

      await submitCredentials(wrapper);

      expect(useRouter().currentRoute.value.path).toBe("/packages");
    });

    it("hands the next path to the verification callback", async () => {
      const wrapper = await mountSuspended(LoginPage, { route: "/login?next=/submit" });

      await submitCredentials(wrapper);

      const { callbackURL } = signIn().mock.calls[0]![0];
      expect(new URL(callbackURL).searchParams.get("next")).toBe("/submit");
    });

    it("sends an unverified account to verify its email, keeping a safe next path", async () => {
      signIn().mockResolvedValue({
        data: null,
        error: { code: "EMAIL_NOT_VERIFIED", message: "Email not verified" },
      });
      const wrapper = await mountSuspended(LoginPage, { route: "/login?next=/submit" });

      await submitCredentials(wrapper);

      const location = useRouter().currentRoute.value;
      expect(location.path).toBe("/verify-email");
      expect(location.query).toEqual({ email: "priya@example.com", next: "/submit" });
      expect(wrapper.find('[data-testid="login-error"]').exists()).toBe(false);
    });

    it("drops an unsafe next path when sending an unverified account to verify", async () => {
      signIn().mockResolvedValue({
        data: null,
        error: { code: "EMAIL_NOT_VERIFIED", message: "Email not verified" },
      });
      const wrapper = await mountSuspended(LoginPage, {
        route: { path: "/login", query: { next: "//evil.example" } },
      });

      await submitCredentials(wrapper);

      expect(useRouter().currentRoute.value.query).toEqual({ email: "priya@example.com" });
    });
  });

  describe("failed sign in", () => {
    it("shows a wrong password inline and stays on the page", async () => {
      signIn().mockResolvedValue({
        data: null,
        error: { code: "INVALID_EMAIL_OR_PASSWORD", message: "Invalid email or password" },
      });
      const wrapper = await mountSuspended(LoginPage, { route: "/login" });

      await submitCredentials(wrapper);

      expect(wrapper.find('[data-testid="login-error"]').exists()).toBe(true);
      expect(useRouter().currentRoute.value.path).toBe("/login");
    });

    it("clears the error when the next attempt starts", async () => {
      signIn().mockResolvedValueOnce({
        data: null,
        error: { code: "INVALID_EMAIL_OR_PASSWORD", message: "Invalid email or password" },
      });
      const wrapper = await mountSuspended(LoginPage, { route: "/login" });
      await submitCredentials(wrapper);
      signIn().mockReturnValue(new Promise(() => {}));
      signIn().mockClear();

      await wrapper.get("form").trigger("submit");
      await vi.waitFor(() => expect(signIn()).toHaveBeenCalled());
      await flushPromises();

      expect(wrapper.find('[data-testid="login-error"]').exists()).toBe(false);
    });

    it("shows an error when the request itself rejects with a non-Error", async () => {
      signIn().mockRejectedValue("network down");
      const wrapper = await mountSuspended(LoginPage, { route: "/login" });

      await submitCredentials(wrapper);

      expect(wrapper.find('[data-testid="login-error"]').exists()).toBe(true);
      expect(useRouter().currentRoute.value.path).toBe("/login");
    });
  });

  describe("notices from the query", () => {
    it("shows one success toast for a verified email and removes the flag", async () => {
      await mountSuspended(LoginPage, { route: "/login?verified=1&next=/submit" });
      await flushPromises();

      expect(listToasts()).toEqual([{ color: "success", icon: "i-lucide-badge-check" }]);
      await vi.waitFor(() =>
        expect(useRouter().currentRoute.value.query).toEqual({ next: "/submit" }),
      );
    });

    it("shows one success toast for a password reset and removes the flag", async () => {
      await mountSuspended(LoginPage, { route: "/login?reset=1" });
      await flushPromises();

      expect(listToasts()).toEqual([{ color: "success", icon: "i-lucide-key-round" }]);
      await vi.waitFor(() => expect(useRouter().currentRoute.value.query).toEqual({}));
    });

    it("shows both toasts when both flags are present", async () => {
      await mountSuspended(LoginPage, { route: "/login?verified=1&reset=1" });
      await flushPromises();

      expect(listToasts()).toHaveLength(2);
    });

    it("shows no toast for other flag values", async () => {
      await mountSuspended(LoginPage, { route: "/login?verified=0&reset=yes" });
      await flushPromises();

      expect(listToasts()).toEqual([]);
      expect(useRouter().currentRoute.value.query).toEqual({ verified: "0", reset: "yes" });
    });
  });
});
