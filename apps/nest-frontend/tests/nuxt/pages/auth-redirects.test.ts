import { computed } from "vue";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { mockNuxtImport } from "@nuxt/test-utils/runtime";
import { makeUser } from "~~/tests/helpers/mockUser";

type UserState = { isLoggedIn: boolean; user: ReturnType<typeof makeUser> | null };

const { userState } = vi.hoisted(() => ({
  userState: { current: { isLoggedIn: false, user: null } as UserState },
}));

mockNuxtImport("useUser", () => () => computed(() => userState.current));

function signInAs(systemRole: "admin" | "moderator" | "user") {
  userState.current = { isLoggedIn: true, user: makeUser({ systemRole }) };
}

beforeEach(async () => {
  userState.current = { isLoggedIn: false, user: null };
  clearError();
  await useRouter().push("/packages");
});

describe("auth redirects", { timeout: 30_000 }, () => {
  describe("signed out visitor", () => {
    it.each(["/submissions", "/submit", "/moderation", "/moderation?status=approved&page=2"])(
      "is sent from %s to login carrying the full path",
      async (target) => {
        const router = useRouter();

        await router.push(target);

        const location = router.currentRoute.value;
        expect(location.path).toBe("/login");
        expect(location.query.next).toBe(target);
      },
    );

    it("can open the guest pages", async () => {
      const router = useRouter();

      await router.push("/login");

      expect(router.currentRoute.value.path).toBe("/login");
    });
  });

  describe("signed in user on a guest page", () => {
    beforeEach(() => signInAs("user"));

    it("goes to the safe next path", async () => {
      const router = useRouter();

      await router.push("/login?next=/submit");

      expect(router.currentRoute.value.path).toBe("/submit");
    });

    it("keeps the query of the next path", async () => {
      const router = useRouter();

      await router.push({ path: "/login", query: { next: "/submissions?status=approved" } });

      expect(router.currentRoute.value.fullPath).toBe("/submissions?status=approved");
    });

    it("falls back to the package list without a next path", async () => {
      const router = useRouter();

      await router.push("/login");

      expect(router.currentRoute.value.path).toBe("/packages");
    });

    it.each(["//evil.example", "/\\evil.example", "https://evil.example"])(
      "ignores the unsafe next path %s",
      async (next) => {
        const router = useRouter();

        await router.push({ path: "/login", query: { next } });

        expect(router.currentRoute.value.path).toBe("/packages");
      },
    );

    it.each(["/signup", "/verify-email"])("is also sent away from %s", async (target) => {
      const router = useRouter();

      await router.push(target);

      expect(router.currentRoute.value.path).toBe("/packages");
    });
  });

  describe("moderation", () => {
    it("refuses a plain user with a 403", async () => {
      signInAs("user");
      const router = useRouter();

      await router.push("/moderation").catch(() => undefined);

      expect(useError().value).toMatchObject({ status: 403 });
    });

    it.each(["moderator", "admin"] as const)("lets a %s in", async (systemRole) => {
      signInAs(systemRole);
      const router = useRouter();

      await router.push("/moderation?status=approved");

      expect(router.currentRoute.value.fullPath).toBe("/moderation?status=approved");
    });
  });
});
