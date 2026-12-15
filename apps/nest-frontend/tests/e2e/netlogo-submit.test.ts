import { createPage } from "@nuxt/test-utils/e2e";
import { describe, expect, it } from "vitest";
import type { SubmissionDetail } from "~/features/submissions/types";
import { signUpAndVerify } from "./helpers/auth";
import { dumpOnFailure } from "./helpers/debug";
import {
  buildBundle,
  buildPackageMetadata,
  encodeNetLogoFragment,
  fieldInput,
  submitBundle,
} from "./helpers/submit";
import { appUrl, e2eSetup } from "./setup";

const apiBase = process.env.NUXT_PUBLIC_API_BASE ?? "http://localhost:3000";
const netLogoReturnUrl = "http://127.0.0.1:9123/nest-return";
const foreignReturnUrl = "https://evil.example/steal";
const inFlightStatuses = ["pending", "processing", "in_review"];

type Page = Awaited<ReturnType<typeof createPage>>;

function returnLink(page: Page) {
  return page.getByTestId("return-to-netlogo");
}

function inFlightBadge(page: Page) {
  return page
    .locator(inFlightStatuses.map((status) => `[data-testid="status-badge"][data-status="${status}"]`).join(", "))
    .first();
}

async function openFromNetLogoSignedOut(page: Page, fragment: string) {
  await page.goto(appUrl(`/submit${fragment}`));
  await page.waitForURL((url) => url.pathname === "/login", { timeout: 30_000 });
  await signUpAndVerify(page, "/submit");
}

describe("NetLogo handoff to /submit", async () => {
  await e2eSetup();

  it("keeps the NetLogo metadata through sign up and shows the return link after submit", async () => {
    const page = await createPage();
    try {
      const metadata = buildPackageMetadata();
      await openFromNetLogoSignedOut(page, encodeNetLogoFragment(metadata, netLogoReturnUrl));

      await expect.poll(() => fieldInput(page, "name").inputValue()).toBe(metadata.name);
      expect(await fieldInput(page, "version").inputValue()).toBe(metadata.version);
      expect(await fieldInput(page, "displayName").inputValue()).toBe(metadata.displayName);
      expect(await fieldInput(page, "longDescription").inputValue()).toBe(
        metadata.longDescription,
      );
      expect(await fieldInput(page, "license").inputValue()).toBe(metadata.license);

      const id = await submitBundle(page, buildBundle(metadata));

      expect(new URL(page.url()).searchParams.get("return")).toBe(netLogoReturnUrl);
      await returnLink(page).waitFor({ state: "visible" });
      expect(await returnLink(page).getAttribute("href")).toBe(netLogoReturnUrl);
      await inFlightBadge(page).waitFor({ state: "visible" });

      const response = await page.request.get(`${apiBase}/api/v1/submissions/${id}`);
      const stored = (await response.json()) as SubmissionDetail;
      expect(stored).toMatchObject({
        name: metadata.name,
        version: metadata.version,
        displayName: metadata.displayName,
        shortDescription: metadata.shortDescription,
        longDescription: metadata.longDescription,
        license: metadata.license,
      });

      await page.goto(appUrl(`/submit${encodeNetLogoFragment(metadata, netLogoReturnUrl)}`));
      await expect.poll(() => fieldInput(page, "name").inputValue()).toBe(metadata.name);
      await page.locator("input[type='file']").setInputFiles(buildBundle(metadata));
      const submit = page.getByTestId("submission-submit");
      await expect.poll(() => submit.isEnabled(), { timeout: 30_000 }).toBe(true);
      await submit.click();

      await page.getByTestId("submit-failure").waitFor();
      expect(await returnLink(page).getAttribute("href")).toBe(netLogoReturnUrl);
      await page.close();
    } catch (err) {
      await dumpOnFailure(page, "netlogo-submit", err);
    }
  });

  it("drops a return URL on a foreign host", async () => {
    const page = await createPage();
    try {
      const metadata = buildPackageMetadata();
      await openFromNetLogoSignedOut(page, encodeNetLogoFragment(metadata, foreignReturnUrl));
      await expect
        .poll(() => fieldInput(page, "name").inputValue())
        .toBe(metadata.name);

      await submitBundle(page, buildBundle(metadata));

      await inFlightBadge(page).waitFor({ state: "visible" });
      expect(new URL(page.url()).searchParams.has("return")).toBe(false);
      expect(await returnLink(page).count()).toBe(0);
      await page.close();
    } catch (err) {
      await dumpOnFailure(page, "netlogo-foreign-return", err);
    }
  });
});
