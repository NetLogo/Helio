import type { Page } from "playwright-core";
import { expect } from "vitest";
import type { SubmissionMetadata, SubmissionStatus } from "~/features/submissions/types";
import { uniqueStamp } from "./auth";
import { fillField } from "./form";

export interface BundleFile {
  name: string;
  mimeType: string;
  buffer: Buffer;
}

type SubmissionField = "name" | "version" | "displayName" | "shortDescription" | "longDescription" | "license";
const SUBMIT_TIMEOUT = 30_000;
const PROCESSING_TIMEOUT = 60_000;
const SUBMISSION_PATH = /\/submissions\/([^/?#]+)/;
const ZIP_END_OF_CENTRAL_DIRECTORY = [0x50, 0x4b, 0x05, 0x06];
const ZIP_EMPTY_RECORD_FIELD_BYTES = 16;

export function buildPackageMetadata(): SubmissionMetadata {
  const stamp = uniqueStamp();
  return {
    name: `e2e-${stamp}`,
    version: "1.0.0",
    displayName: `E2E package ${stamp}`,
    shortDescription: "A package made by the browser e2e suite.",
    longDescription: "Created by the Nest browser e2e suite.\nSafe to delete.",
    contributors: [],
    license: "MIT",
  };
}

// An empty archive whose zip comment is the package name, so every run uploads bytes no other run shares.
export function buildBundle(metadata: Pick<SubmissionMetadata, "name" | "version">): BundleFile {
  const comment = Buffer.from(metadata.name);
  const commentLength = Buffer.alloc(2);
  commentLength.writeUInt16LE(comment.length);
  const emptyZip = Buffer.concat([
    Buffer.from(ZIP_END_OF_CENTRAL_DIRECTORY),
    Buffer.alloc(ZIP_EMPTY_RECORD_FIELD_BYTES),
    commentLength,
    comment,
  ]);
  return {
    name: `${metadata.name}-${metadata.version}.zip`,
    mimeType: "application/zip",
    buffer: emptyZip,
  };
}

export function encodeNetLogoFragment(metadata: SubmissionMetadata, returnUrl: string): string {
  const encoded = Buffer.from(JSON.stringify(metadata)).toString("base64url");
  return `#${new URLSearchParams({ metadata: encoded, return: returnUrl }).toString()}`;
}

export function fieldInput(page: Page, field: SubmissionField) {
  return page.locator(`[data-field="${field}"]`).locator("input:not([type='hidden']), textarea").first();
}

export async function fillSubmissionForm(page: Page, metadata: SubmissionMetadata): Promise<void> {
  await fillField(fieldInput(page, "name"), metadata.name);
  await fillField(fieldInput(page, "version"), metadata.version);
  await fillField(fieldInput(page, "displayName"), metadata.displayName);
  await fillField(fieldInput(page, "shortDescription"), metadata.shortDescription);
  await fillField(fieldInput(page, "longDescription"), metadata.longDescription);
  await fillField(fieldInput(page, "license"), metadata.license);
}

export async function submitBundle(page: Page, bundle: BundleFile): Promise<string> {
  await page.locator("input[type='file']").setInputFiles(bundle);
  const submit = page.getByTestId("submission-submit");
  const token = page.locator("input[name='cf-turnstile-response']");
  await expect.poll(() => token.inputValue(), { timeout: SUBMIT_TIMEOUT }).not.toBe("");
  await submit.click();
  await page.waitForURL(SUBMISSION_PATH, { timeout: SUBMIT_TIMEOUT });
  const id = SUBMISSION_PATH.exec(new URL(page.url()).pathname)?.[1];
  if (!id) throw new Error(`No submission id in ${page.url()}`);
  return id;
}

export async function waitForStatus(page: Page, status: SubmissionStatus) {
  await page
    .locator(`[data-testid="status-badge"][data-status="${status}"]`)
    .first()
    .waitFor({ state: "visible", timeout: PROCESSING_TIMEOUT });
}
