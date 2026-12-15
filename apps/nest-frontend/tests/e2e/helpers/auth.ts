import type { Page } from "playwright-core";
import { fillField } from "./form";
import { extractLink, waitForMessageTo } from "./mailpit";
import { gotoHydrated } from "./nav";

export interface E2eUser {
  email: string;
  password: string;
  name: string;
}

const PASSWORD = "Test12345!";
const VERIFY_LINK = /https?:\/\/[^\s"'<>]*\/api\/auth\/verify-email\?[^\s"'<>]+/;
const NAVIGATION_TIMEOUT = 30_000;

export const seededModerator = {
  email: process.env.E2E_MODERATOR_EMAIL ?? "mod@example.com",
  password: process.env.E2E_MODERATOR_PASSWORD ?? "Password123!",
};

export function uniqueStamp(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export function buildRandomUser(): E2eUser {
  const stamp = uniqueStamp();
  return {
    email: `e2e+${stamp}@example.test`,
    password: PASSWORD,
    name: `E2E User ${stamp}`,
  };
}

export async function fillSignUpForm(page: Page, user: E2eUser): Promise<void> {
  await fillField(page.locator('input[name="name"]'), user.name);
  await fillField(page.locator('input[name="email"]'), user.email);
  await fillField(page.locator('input[name="password"]'), user.password);
  await fillField(page.locator('input[name="confirmPassword"]'), user.password);
  await page.locator('main button[type="submit"]').click();
  await page.waitForURL(/\/verify-email/, { timeout: NAVIGATION_TIMEOUT });
}

export async function signUpRandomUser(page: Page, signupPath = "/signup"): Promise<E2eUser> {
  const user = buildRandomUser();
  await gotoHydrated(page, signupPath);
  await fillSignUpForm(page, user);
  return user;
}

export async function followVerificationLink(page: Page, user: E2eUser): Promise<void> {
  const messageId = await waitForMessageTo(user.email);
  const link = await extractLink(messageId, VERIFY_LINK);
  await page.goto(link);
}

export async function signUpAndVerify(page: Page, nextPath: string): Promise<E2eUser> {
  const user = await signUpRandomUser(page, `/signup?next=${encodeURIComponent(nextPath)}`);
  await followVerificationLink(page, user);
  await page.waitForURL((url) => url.pathname === nextPath, { timeout: NAVIGATION_TIMEOUT });
  return user;
}

export async function signIn(
  page: Page,
  creds: { email: string; password: string },
  nextPath: string,
): Promise<void> {
  await gotoHydrated(page, `/login?next=${encodeURIComponent(nextPath)}`);
  await fillField(page.locator('input[name="email"]'), creds.email);
  await fillField(page.locator('input[name="password"]'), creds.password);
  await page.locator('main button[type="submit"]').click();
  await page.waitForURL((url) => url.pathname === nextPath, { timeout: NAVIGATION_TIMEOUT });
}
