import type { Page } from "playwright-core";
import { waitForHydration } from "@nuxt/test-utils/e2e";
import { appUrl } from "../setup";

export async function gotoHydrated(page: Page, path: string): Promise<void> {
  const target = appUrl(path);
  await page.goto(target);
  await waitForHydration(page, target, "hydration");
}
