import { createPage } from "@nuxt/test-utils/e2e";
import type { SubmissionMetadata } from "~/features/submissions/types";
import { seededModerator, signIn, signUpAndVerify } from "./auth";
import { gotoHydrated } from "./nav";
import { buildBundle, buildPackageMetadata, fillSubmissionForm, submitBundle, waitForStatus } from "./submit";

export type E2ePage = Awaited<ReturnType<typeof createPage>>;

export interface SubmittedPackage {
  id: string;
  metadata: SubmissionMetadata;
  bundle: ReturnType<typeof buildBundle>;
}

export async function submitAsNewUser(page: E2ePage): Promise<SubmittedPackage> {
  const metadata = buildPackageMetadata();
  const bundle = buildBundle(metadata);
  await signUpAndVerify(page, "/submit");
  await fillSubmissionForm(page, metadata);
  const id = await submitBundle(page, bundle);
  await waitForStatus(page, "in_review");
  return { id, metadata, bundle };
}

export async function openAsModerator(submissionId: string): Promise<E2ePage> {
  const page = await createPage();
  const path = `/submissions/${submissionId}`;
  await signIn(page, seededModerator, path);
  await gotoHydrated(page, path);
  return page;
}


export async function openDecisionDialog(
  page: E2ePage,
  triggerTestId: string,
) {
  const confirm = page.getByTestId("confirm-submit");
  await page.getByTestId(triggerTestId).click();
  await confirm.waitFor({ state: "visible" });
  return confirm;
}
