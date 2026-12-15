import { createPage } from "@nuxt/test-utils/e2e";
import { describe, expect, it } from "vitest";
import { dumpOnFailure } from "./helpers/debug";
import { openAsModerator, openDecisionDialog, submitAsNewUser } from "./helpers/journey";
import { gotoHydrated } from "./helpers/nav";
import { waitForStatus } from "./helpers/submit";
import { e2eSetup } from "./setup";

const PUBLISH_TIMEOUT = 60_000;

async function readBytes(url: string): Promise<Buffer> {
  const response = await fetch(url);
  expect(response.status, url).toBe(200);
  return Buffer.from(await response.arrayBuffer());
}

describe("submit, approve, download", async () => {
  await e2eSetup();

  it("publishes an approved submission with a bundle download and a NetLogo deep link for an anonymous visitor", async () => {
    const submitter = await createPage();
    let moderator: Awaited<ReturnType<typeof createPage>> | undefined;
    let visitor: Awaited<ReturnType<typeof createPage>> | undefined;
    try {
      const { id, metadata, bundle } = await submitAsNewUser(submitter);

      moderator = await openAsModerator(id);
      const confirm = await openDecisionDialog(moderator, "approve-submission");
      await confirm.click();
      await waitForStatus(moderator, "approved");

      visitor = await createPage();
      const packagePath = `/packages/${metadata.name}`;
      await expect
        .poll(
          async () => {
            await gotoHydrated(visitor!, packagePath);
            return visitor!.getByTestId("download-bundle").count();
          },
          { timeout: PUBLISH_TIMEOUT, interval: 2_000 },
        )
        .toBe(1);

      const bundleUrl = await visitor.getByTestId("download-bundle").getAttribute("href");
      const deepLink = await visitor.getByTestId("view-netlogo").getAttribute("href");
      expect(bundleUrl).toBeTruthy();
      expect(deepLink).toBe(`netlogo://desktop/libraries/view/${metadata.name}`);
      expect((await readBytes(bundleUrl!)).equals(bundle.buffer)).toBe(true);

      await Promise.all([submitter.close(), moderator.close(), visitor.close()]);
    } catch (err) {
      await dumpOnFailure(visitor ?? moderator ?? submitter, "publish-download", err);
    }
  });
});
