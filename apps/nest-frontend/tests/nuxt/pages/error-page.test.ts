import { describe, expect, it, vi } from "vitest";
import { createError } from "#app";
import { computed } from "vue";
import { mockNuxtImport, mountSuspended } from "@nuxt/test-utils/runtime";
import ErrorPage from "~/error.vue";
import { makeSession, makeUser } from "~~/tests/helpers/mockUser";

const { userState } = vi.hoisted(() => ({
  userState: { current: { isLoggedIn: false, user: null } as unknown },
}));

mockNuxtImport("useUser", () => () => computed(() => userState.current));

describe("error page", () => {
  it("names the missing path and links back to the packages", async () => {
    const wrapper = await mountSuspended(ErrorPage, {
      props: { error: createError({ status: 404, message: "Page not found: /packages/no-such-package" }) },
      route: "/packages/no-such-package",
    });

    expect(wrapper.get('[data-testid="error-heading"]').attributes("data-kind")).toBe("not-found");
    expect(wrapper.get('[data-testid="error-detail"]').text()).toContain("/packages/no-such-package");
    expect(wrapper.get('[data-testid="error-back"]').attributes("href")).toBe("/packages");
  });

  it("keeps internal error messages off the page", async () => {
    const wrapper = await mountSuspended(ErrorPage, {
      props: { error: createError({ status: 500, message: "connect ECONNREFUSED 10.0.0.4:5432" }) },
    });

    expect(wrapper.get('[data-testid="error-heading"]').attributes("data-kind")).toBe("failed");
    expect(wrapper.text()).not.toContain("ECONNREFUSED");
  });

  it("tells a signed in author the page is for moderators and offers a way out", async () => {
    const user = makeUser({ id: "user-1", name: "Priya Author", systemRole: "user" });
    userState.current = { ...user, isLoggedIn: true, user, session: makeSession(user.id) };

    const wrapper = await mountSuspended(ErrorPage, {
      props: { error: createError({ status: 403 }) },
    });

    expect(wrapper.get('[data-testid="error-heading"]').attributes("data-kind")).toBe("forbidden");
    expect(wrapper.get('[data-testid="error-detail"]').text()).toContain("Priya Author");
    expect(wrapper.get('[data-testid="error-back"]').attributes("href")).toBe("/packages");
    expect(wrapper.get('[data-testid="error-submissions"]').attributes("href")).toBe("/submissions");
  });

  it("offers no submissions link to a signed out visitor on a forbidden page", async () => {
    userState.current = { isLoggedIn: false, user: null };

    const wrapper = await mountSuspended(ErrorPage, {
      props: { error: createError({ status: 403 }) },
    });

    expect(wrapper.get('[data-testid="error-heading"]').attributes("data-kind")).toBe("forbidden");
    expect(wrapper.find('[data-testid="error-submissions"]').exists()).toBe(false);
  });

  it("leaves the error and lands on the package list from the back link", async () => {
    const error = createError({ status: 404, message: "Page not found", fatal: true });
    showError(error);
    const wrapper = await mountSuspended(ErrorPage, {
      props: { error },
      route: "/packages/no-such-package",
    });

    await wrapper.get('[data-testid="error-back"]').trigger("click");

    await vi.waitFor(() => expect(useRouter().currentRoute.value.path).toBe("/packages"));
    expect(useError().value).toBeFalsy();
  });
});
