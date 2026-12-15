import { createPage } from "@nuxt/test-utils/e2e";
import { describe, expect, it } from "vitest";
import { dumpOnFailure } from "./helpers/debug";
import { openAsModerator, openDecisionDialog, submitAsNewUser } from "./helpers/journey";
import { gotoHydrated } from "./helpers/nav";
import { waitForStatus } from "./helpers/submit";
import { e2eSetup } from "./setup";

const rejectionNote = "The bundle is empty. Add the extension jar and submit again.";

describe("reject with a note", async () => {
  await e2eSetup();

  it("needs a note to reject and shows the note to the submitter", async () => {
    const submitter = await createPage();
    let moderator: Awaited<ReturnType<typeof createPage>> | undefined;
    try {
      const { id } = await submitAsNewUser(submitter);

      moderator = await openAsModerator(id);
      const confirm = await openDecisionDialog(moderator, "reject-submission");
      expect(await confirm.isDisabled()).toBe(true);

      await moderator.getByTestId("reject-note-field").locator("textarea").fill(rejectionNote);
      expect(await confirm.isEnabled()).toBe(true);
      await confirm.click();
      await waitForStatus(moderator, "rejected");

      await gotoHydrated(submitter, `/submissions/${id}`);
      await waitForStatus(submitter, "rejected");
      await submitter
        .getByTestId("submission-note")
        .filter({ hasText: rejectionNote })
        .waitFor({ state: "visible" });

      await Promise.all([submitter.close(), moderator.close()]);
    } catch (err) {
      await dumpOnFailure(moderator ?? submitter, "reject", err);
    }
  });
});
