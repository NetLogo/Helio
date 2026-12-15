import type { Locator } from "playwright-core";
import { expect } from "vitest";

export async function fillField(locator: Locator, value: string): Promise<void> {
  await locator.waitFor({ state: "visible" });
  await expect
    .poll(
      async () => {
        await locator.fill(value);
        return locator.inputValue();
      },
      { timeout: 10_000, interval: 150 },
    )
    .toBe(value);
}
