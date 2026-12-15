import { flushPromises } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { mockNuxtImport, mountSuspended } from "@nuxt/test-utils/runtime";
import ResetPasswordPage from "~/pages/(auth)/reset-password.vue";
import { withAuthMock } from "~~/tests/helpers/authApp";
import { buildAuthMock, type AuthMock } from "~~/tests/helpers/mockUser";

const { authMock } = vi.hoisted(() => ({ authMock: { current: null as AuthMock | null } }));

mockNuxtImport("useNuxtApp", (original) => {
  return (...args: Parameters<typeof useNuxtApp>) =>
    withAuthMock((original as typeof useNuxtApp)(...args), authMock.current);
});

type Wrapper = Awaited<ReturnType<typeof mountSuspended>>;

const newPassword = "Strongpass1!";

function client() {
  return authMock.current!.client;
}

function alert(wrapper: Wrapper, testid: string) {
  return wrapper.find(`[data-testid="${testid}"]`);
}

function location() {
  return useRouter().currentRoute.value;
}

async function submit(wrapper: Wrapper) {
  await wrapper.get("form").trigger("submit");
  await flushPromises();
}

async function submitNewPassword(wrapper: Wrapper, confirm = newPassword) {
  const [password, confirmation] = wrapper.findAll('input[type="password"]');
  await password!.setValue(newPassword);
  await confirmation!.setValue(confirm);
  await submit(wrapper);
}

function setUp(loggedIn: boolean) {
  authMock.current = buildAuthMock({ loggedIn, user: { email: "ada@example.com" } });
  client().requestPasswordReset.mockResolvedValue({ data: {}, error: null });
  client().resetPassword.mockResolvedValue({ data: {}, error: null });
}

beforeEach(async () => {
  setUp(false);
  useToast().clear();
  await useRouter().push("/packages");
});

describe("reset password page", { timeout: 30_000 }, () => {
  describe("requesting a link", () => {
    it("shows the email form, not the password form, without a token", async () => {
      const wrapper = await mountSuspended(ResetPasswordPage, { route: "/reset-password" });

      expect(wrapper.find('input[type="email"]').exists()).toBe(true);
      expect(wrapper.find('input[type="password"]').exists()).toBe(false);
    });

    it("prefills the email from the query", async () => {
      const wrapper = await mountSuspended(ResetPasswordPage, {
        route: "/reset-password?email=priya@example.com",
      });

      expect((wrapper.get('input[type="email"]').element as HTMLInputElement).value).toBe(
        "priya@example.com",
      );
    });

    it("prefills the email of a signed in user when the query has none", async () => {
      setUp(true);
      const wrapper = await mountSuspended(ResetPasswordPage, { route: "/reset-password" });

      expect((wrapper.get('input[type="email"]').element as HTMLInputElement).value).toBe(
        "ada@example.com",
      );
    });

    it("asks for the link and keeps the address in the URL", async () => {
      const wrapper = await mountSuspended(ResetPasswordPage, {
        route: "/reset-password?email=priya@example.com",
      });

      await submit(wrapper);

      const input = client().requestPasswordReset.mock.calls[0]![0];
      expect(input.email).toBe("priya@example.com");
      expect(new URL(input.redirectTo).pathname).toBe("/reset-password");
      expect(location().path).toBe("/reset-password");
      expect(location().query).toEqual({ email: "priya@example.com" });
    });

    it("does not call the API for an invalid email", async () => {
      const wrapper = await mountSuspended(ResetPasswordPage, { route: "/reset-password" });
      await wrapper.get('input[type="email"]').setValue("not-an-email");

      await submit(wrapper);

      expect(client().requestPasswordReset).not.toHaveBeenCalled();
      expect(alert(wrapper, "reset-request-error").exists()).toBe(true);
    });

    it("offers another attempt only after a successful request", async () => {
      const wrapper = await mountSuspended(ResetPasswordPage, {
        route: "/reset-password?email=priya@example.com",
      });
      const buttonsBefore = wrapper.findAll("button").length;

      await submit(wrapper);

      expect(alert(wrapper, "reset-request-success").exists()).toBe(true);
      expect(alert(wrapper, "reset-request-error").exists()).toBe(false);
      expect(wrapper.findAll("button").length).toBe(buttonsBefore + 1);
    });

    it("does not offer another attempt when the request fails", async () => {
      client().requestPasswordReset.mockResolvedValue({
        data: null,
        error: { message: "Too many requests" },
      });
      const wrapper = await mountSuspended(ResetPasswordPage, {
        route: "/reset-password?email=priya@example.com",
      });
      const buttonsBefore = wrapper.findAll("button").length;

      await submit(wrapper);

      expect(alert(wrapper, "reset-request-error").exists()).toBe(true);
      expect(alert(wrapper, "reset-request-success").exists()).toBe(false);
      expect(wrapper.findAll("button").length).toBe(buttonsBefore);
    });

    it("ignores a second submit while the first request runs", async () => {
      client().requestPasswordReset.mockReturnValue(new Promise(() => {}));
      const wrapper = await mountSuspended(ResetPasswordPage, {
        route: "/reset-password?email=priya@example.com",
      });

      await submit(wrapper);
      await submit(wrapper);

      expect(client().requestPasswordReset).toHaveBeenCalledOnce();
    });
  });

  describe("choosing a new password", () => {
    it("shows the password form instead of the email form with a token", async () => {
      const wrapper = await mountSuspended(ResetPasswordPage, {
        route: "/reset-password?token=abc",
      });

      expect(wrapper.findAll('input[type="password"]')).toHaveLength(2);
      expect(wrapper.find('input[type="email"]').exists()).toBe(false);
    });

    it("sends the token and the new password, then goes to login with the reset flag", async () => {
      const wrapper = await mountSuspended(ResetPasswordPage, {
        route: "/reset-password?token=abc",
      });

      await submitNewPassword(wrapper);

      expect(client().resetPassword).toHaveBeenCalledWith({ token: "abc", newPassword });
      await vi.waitFor(() => expect(location().path).toBe("/login"));
      expect(location().query).toEqual({ reset: "1" });
    });

    it("keeps a signed in user signed in and sends them to the package list with a toast", async () => {
      setUp(true);
      const wrapper = await mountSuspended(ResetPasswordPage, {
        route: "/reset-password?token=abc",
      });

      await submitNewPassword(wrapper);

      await vi.waitFor(() => expect(location().path).toBe("/packages"));
      expect(useToast().toasts.value.map((toast) => toast.color)).toEqual(["success"]);
    });

    it("does not call the API when the confirmation differs", async () => {
      const wrapper = await mountSuspended(ResetPasswordPage, {
        route: "/reset-password?token=abc",
      });

      await submitNewPassword(wrapper, `${newPassword}x`);

      expect(client().resetPassword).not.toHaveBeenCalled();
      expect(alert(wrapper, "reset-error").exists()).toBe(true);
      expect(location().path).toBe("/reset-password");
    });

    it("does not call the API for a weak password", async () => {
      const wrapper = await mountSuspended(ResetPasswordPage, {
        route: "/reset-password?token=abc",
      });
      const [password, confirmation] = wrapper.findAll('input[type="password"]');
      await password!.setValue("short");
      await confirmation!.setValue("short");

      await submit(wrapper);

      expect(client().resetPassword).not.toHaveBeenCalled();
      expect(alert(wrapper, "reset-error").exists()).toBe(true);
    });

    it("returns to the form flagged with an invalid token when the token is rejected", async () => {
      client().resetPassword.mockResolvedValue({
        data: null,
        error: { code: "INVALID_TOKEN", message: "Invalid token" },
      });
      const wrapper = await mountSuspended(ResetPasswordPage, {
        route: "/reset-password?token=stale",
      });

      await submitNewPassword(wrapper);

      await vi.waitFor(() => expect(location().query).toEqual({ error: "INVALID_TOKEN" }));
      expect(location().path).toBe("/reset-password");
    });

    it("stays on the form for any other failure", async () => {
      client().resetPassword.mockResolvedValue({
        data: null,
        error: { code: "SERVER_ERROR", message: "Try again later" },
      });
      const wrapper = await mountSuspended(ResetPasswordPage, {
        route: "/reset-password?token=abc",
      });

      await submitNewPassword(wrapper);

      expect(location().path).toBe("/reset-password");
      expect(location().query).toEqual({ token: "abc" });
      expect(alert(wrapper, "reset-error").exists()).toBe(true);
      expect(wrapper.findAll('input[type="password"]')).toHaveLength(2);
    });

    it("warns about an invalid token only when the url flags it", async () => {
      const flagged = await mountSuspended(ResetPasswordPage, {
        route: "/reset-password?error=INVALID_TOKEN",
      });
      expect(alert(flagged, "reset-invalid-token").exists()).toBe(true);

      const plain = await mountSuspended(ResetPasswordPage, { route: "/reset-password?token=abc" });
      expect(alert(plain, "reset-invalid-token").exists()).toBe(false);
    });

    it("returns to the request form, keeping the email, from the new link button", async () => {
      const wrapper = await mountSuspended(ResetPasswordPage, {
        route: "/reset-password?token=abc&email=priya@example.com",
      });

      await wrapper.get("form + div button").trigger("click");
      await flushPromises();

      await vi.waitFor(() => expect(location().query).toEqual({ email: "priya@example.com" }));
    });
  });
});
