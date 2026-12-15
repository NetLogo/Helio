import submissionUi from "~/features/submissions/submission-ui.json";
import { newVersionQueryKey, resubmitQueryKey } from "~/features/submissions/paths";
import type { SubmissionMetadata } from "~/features/submissions/types";

export type NetLogoHandoff = {
  metadata: Partial<SubmissionMetadata>;
  returnUrl: string | null;
};

type HandoffStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const { fragmentKeys, stashKey, stashTtlMs, returnUrl: returnUrlRule } = submissionUi.handoff;

const textFields = [
  "name",
  "version",
  "displayName",
  "shortDescription",
  "longDescription",
  "homepage",
  "license",
] as const satisfies ReadonlyArray<keyof SubmissionMetadata>;

export function isAllowedReturnUrl(url: string): boolean {
  if (!URL.canParse(url)) return false;
  const { protocol, hostname } = new URL(url);
  return returnUrlRule.protocols.includes(protocol) && returnUrlRule.hosts.includes(hostname);
}

function decodeBase64Url(encoded: string): string | null {
  try {
    const base64 = encoded.replaceAll("-", "+").replaceAll("_", "/");
    const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}

function parseJson(text: string | null): unknown {
  if (text === null) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function pickKnownFields(value: unknown): Partial<SubmissionMetadata> {
  if (!isRecord(value)) return {};
  const metadata: Partial<SubmissionMetadata> = {};
  for (const field of textFields) {
    const fieldValue = value[field];
    if (typeof fieldValue === "string") metadata[field] = fieldValue;
  }
  const contributors = value.contributors;
  if (Array.isArray(contributors) && contributors.every((name) => typeof name === "string")) {
    metadata.contributors = contributors;
  }
  return metadata;
}

function keepAllowedReturnUrl(url: unknown): string | null {
  return typeof url === "string" && isAllowedReturnUrl(url) ? url : null;
}

export function readNetLogoHandoff(hash: string): NetLogoHandoff | null {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  const encodedMetadata = params.get(fragmentKeys.metadata);
  const returnUrl = params.get(fragmentKeys.returnUrl);
  if (encodedMetadata === null && returnUrl === null) return null;
  const metadataJson = encodedMetadata === null ? null : decodeBase64Url(encodedMetadata);
  return {
    metadata: pickKnownFields(parseJson(metadataJson)),
    returnUrl: keepAllowedReturnUrl(returnUrl),
  };
}

export function hasHandoffContent(handoff: NetLogoHandoff): boolean {
  return Object.keys(handoff.metadata).length > 0 || handoff.returnUrl !== null;
}

export function stashHandoff(
  handoff: NetLogoHandoff,
  storage?: HandoffStorage,
  now: number = Date.now(),
): void {
  try {
    (storage ?? localStorage).setItem(stashKey, JSON.stringify({ ...handoff, stashedAt: now }));
  } catch {
    return;
  }
}

function readStashText(storage?: HandoffStorage): string | null {
  try {
    return (storage ?? localStorage).getItem(stashKey);
  } catch {
    return null;
  }
}

export function readStashedHandoff(
  storage?: HandoffStorage,
  now: number = Date.now(),
): NetLogoHandoff | null {
  const stash = parseJson(readStashText(storage));
  if (!isRecord(stash) || typeof stash.stashedAt !== "number") return null;
  if (stash.stashedAt > now || now - stash.stashedAt > stashTtlMs) return null;
  return {
    metadata: pickKnownFields(stash.metadata),
    returnUrl: keepAllowedReturnUrl(stash.returnUrl),
  };
}

export function clearStashedHandoff(storage?: HandoffStorage): void {
  try {
    (storage ?? localStorage).removeItem(stashKey);
  } catch {
    return;
  }
}

export function isNetLogoHandoffVisit(query: Record<string, unknown>): boolean {
  return !(newVersionQueryKey in query) && !(resubmitQueryKey in query);
}

export function takeHandoffForVisit(
  query: Record<string, unknown>,
  storage?: HandoffStorage,
): NetLogoHandoff | null {
  if (isNetLogoHandoffVisit(query)) return readStashedHandoff(storage);
  clearStashedHandoff(storage);
  return null;
}
