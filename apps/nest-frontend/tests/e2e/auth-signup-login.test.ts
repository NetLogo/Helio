import { createPage } from "@nuxt/test-utils/e2e";
import { describe, expect, it } from "vitest";
import { buildRandomUser, signUpAndVerify, signUpRandomUser } from "./helpers/auth";
import { dumpOnFailure } from "./helpers/debug";
import { fillField } from "./helpers/form";
import { gotoHydrated } from "./helpers/nav";
import { e2eSetup } from "./setup";

const nextPath = "/submissions";

async function submitLogIn(page: Awaited<ReturnType<typeof createPage>>, email: string, password: string) {
  await gotoHydrated(page, "/login");
  await fillField(page.locator('input[name="email"]'), email);
  await fillField(page.locator('input[name="password"]'), password);
  const response = page.waitForResponse((r) => r.url().includes("/sign-in/email"), {
    timeout: 30_000,
  });
  await page.locator('main button[type="submit"]').click();
  return response;
}

describe("auth: sign up, verify, log in", async () => {
  await e2eSetup();

  it("signs up a new user and lands on the verify email page", async () => {
    const page = await createPage();
    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });
    try {
      const user = await signUpRandomUser(page);

      expect(new URL(page.url()).searchParams.get("email")).toBe(user.email);
      expect(errors).toEqual([]);
      await page.close();
    } catch (err) {
      await dumpOnFailure(page, "signup", err);
    }
  });

  it("blocks login for a signed up but unverified user", async () => {
    const page = await createPage();
    try {
      const user = await signUpRandomUser(page);

      const response = await submitLogIn(page, user.email, user.password);

      expect(response.ok()).toBe(false);
      await page.waitForURL(/\/verify-email/, { timeout: 30_000 });
      await page.close();
    } catch (err) {
      await dumpOnFailure(page, "unverified-login", err);
    }
  });

  it("rejects login with unknown credentials", async () => {
    const page = await createPage();
    try {
      const stranger = buildRandomUser();

      const response = await submitLogIn(page, stranger.email, stranger.password);

      expect(response.ok()).toBe(false);
      expect(new URL(page.url()).pathname).toBe("/login");
      await page.close();
    } catch (err) {
      await dumpOnFailure(page, "unknown-login", err);
    }
  });

  it("verifies through the emailed link and lands on next signed in", async () => {
    const page = await createPage();
    try {
      await signUpAndVerify(page, nextPath);

      await gotoHydrated(page, nextPath);
      expect(new URL(page.url()).pathname).toBe(nextPath);
      await page.close();
    } catch (err) {
      await dumpOnFailure(page, "verify-next", err);
    }
  });
});
