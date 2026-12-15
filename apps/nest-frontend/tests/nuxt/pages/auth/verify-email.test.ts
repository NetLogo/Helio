import { flushPromises } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mockNuxtImport, mountSuspended } from "@nuxt/test-utils/runtime";
import VerifyEmailPage from "~/pages/(auth)/verify-email.vue";
import { withAuthMock } from "~~/tests/helpers/authApp";
import { buildAuthMock, type AuthMock } from "~~/tests/helpers/mockUser";

const { authMock } = vi.hoisted(() => ({ authMock: { current: null as AuthMock | null } }));

mockNuxtImport("useNuxtApp", (original) => {
  return (...args: Parameters<typeof useNuxtApp>) =>
    withAuthMock((original as typeof useNuxtApp)(...args), authMock.current);
});

type Wrapper = Awaited<ReturnType<typeof mountSuspended>>;

const cooldownMs = 300 * 1000;

function sendVerification() {
  return authMock.current!.client.sendVerificationEmail;
}

function resendButton(wrapper: Wrapper) {
  return wrapper.get('button[type="submit"]');
}

async function resend(wrapper: Wrapper) {
  await wrapper.get("form").trigger("submit");
  await flushPromises();
}

function toastColors() {
  return useToast().toasts.value.map((toast) => toast.color);
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
  authMock.current = buildAuthMock({ loggedIn: false });
  sendVerification().mockResolvedValue({ data: {}, error: null });
  useToast().clear();
  await useRouter().push("/packages");
});

afterEach(() => {
  vi.useRealTimers();
});

describe("verify email page", { timeout: 30_000 }, () => {
  it("allows a resend before any was sent", async () => {
    const wrapper = await mountSuspended(VerifyEmailPage, {
      route: "/verify-email?email=priya@example.com",
    });

    expect(resendButton(wrapper).attributes("disabled")).toBeUndefined();
  });

  it("resends to the address in the query with the next path in the callback", async () => {
    const wrapper = await mountSuspended(VerifyEmailPage, {
      route: "/verify-email?email=priya@example.com&next=/submit",
    });

    await resend(wrapper);

    expect(sendVerification()).toHaveBeenCalledOnce();
    const input = sendVerification().mock.calls[0]![0];
    expect(input.email).toBe("priya@example.com");
    expect(new URL(input.callbackURL).searchParams.get("next")).toBe("/submit");
    expect(toastColors()).toEqual(["success"]);
  });

  it("marks the address as sent in the URL after a resend", async () => {
    const wrapper = await mountSuspended(VerifyEmailPage, {
      route: "/verify-email?email=priya@example.com&next=/submit",
    });

    await resend(wrapper);

    await vi.waitFor(() =>
      expect(useRouter().currentRoute.value.query).toEqual({
        email: "priya@example.com",
        next: "/submit",
        sent: "1",
      }),
    );
  });

  it("blocks another resend until the cooldown has run out", async () => {
    const wrapper = await mountSuspended(VerifyEmailPage, {
      route: "/verify-email?email=priya@example.com",
    });
    await resend(wrapper);
    expect(resendButton(wrapper).attributes("disabled")).toBeDefined();

    await vi.advanceTimersByTimeAsync(cooldownMs - 1000);
    expect(resendButton(wrapper).attributes("disabled")).toBeDefined();

    await vi.advanceTimersByTimeAsync(1000);
    expect(resendButton(wrapper).attributes("disabled")).toBeUndefined();
  });

  it("sends nothing when the form is submitted during the cooldown", async () => {
    const wrapper = await mountSuspended(VerifyEmailPage, {
      route: "/verify-email?email=priya@example.com",
    });
    await resend(wrapper);
    expect(sendVerification()).toHaveBeenCalledOnce();

    await resend(wrapper);
    expect(sendVerification()).toHaveBeenCalledOnce();

    await vi.advanceTimersByTimeAsync(cooldownMs);
    await resend(wrapper);
    expect(sendVerification()).toHaveBeenCalledTimes(2);
  });

  it("stops the countdown when the page unmounts", async () => {
    const wrapper = await mountSuspended(VerifyEmailPage, {
      route: "/verify-email?email=priya@example.com",
    });
    await resend(wrapper);
    expect(vi.getTimerCount()).toBe(1);

    wrapper.unmount();

    expect(vi.getTimerCount()).toBe(0);
  });

  it("stays resendable and shows an error toast when the resend fails", async () => {
    sendVerification().mockResolvedValue({ data: null, error: { message: "Too many requests" } });
    const wrapper = await mountSuspended(VerifyEmailPage, {
      route: "/verify-email?email=priya@example.com",
    });

    await resend(wrapper);

    expect(toastColors()).toEqual(["error"]);
    expect(resendButton(wrapper).attributes("disabled")).toBeUndefined();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("refuses to resend without an address", async () => {
    const wrapper = await mountSuspended(VerifyEmailPage, { route: "/verify-email" });

    await resend(wrapper);

    expect(sendVerification()).not.toHaveBeenCalled();
    expect(toastColors()).toEqual(["error"]);
  });

  it("links to signup keeping a safe next path", async () => {
    const wrapper = await mountSuspended(VerifyEmailPage, {
      route: "/verify-email?email=priya@example.com&next=/submit",
    });

    expect(wrapper.find('a[href="/signup?next=/submit"]').exists()).toBe(true);
  });
});
