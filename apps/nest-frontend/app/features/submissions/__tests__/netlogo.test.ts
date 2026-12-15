import { beforeEach, describe, expect, it } from "vitest";
import { newVersionQueryKey, resubmitQueryKey } from "~/features/submissions/paths";
import submissionUi from "~/features/submissions/submission-ui.json";
import {
  clearStashedHandoff,
  hasHandoffContent,
  isAllowedReturnUrl,
  readNetLogoHandoff,
  readStashedHandoff,
  stashHandoff,
  takeHandoffForVisit,
  type NetLogoHandoff,
} from "~/features/submissions/netlogo";

const netLogoPayload = {
  name: "gis-tools",
  version: "1.2.0",
  displayName: "GIS Tools é",
  shortDescription: "Read shapefiles",
  longDescription: "Line one\nLine two",
  contributors: ["Ada Lovelace"],
  homepage: "https://example.com",
  license: "MIT",
};

const returnUrl = "http://127.0.0.1:9123/done";

function encodeBase64Url(text: string) {
  return Buffer.from(text, "utf-8").toString("base64url");
}

function fragmentOf(metadata: string | null, ret: string | null = returnUrl) {
  const params = new URLSearchParams();
  if (metadata !== null) params.set("metadata", metadata);
  if (ret !== null) params.set("return", ret);
  return `#${params.toString()}`;
}

class MemoryStorage {
  private items = new Map<string, string>();
  getItem(key: string) {
    return this.items.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.items.set(key, value);
  }
  removeItem(key: string) {
    this.items.delete(key);
  }
}

describe("readNetLogoHandoff", () => {
  it("round trips a NetLogo payload unchanged", () => {
    const hash = fragmentOf(encodeBase64Url(JSON.stringify(netLogoPayload)));
    expect(readNetLogoHandoff(hash)).toEqual({ metadata: netLogoPayload, returnUrl });
  });

  it("returns null without handoff keys", () => {
    expect(readNetLogoHandoff("")).toBeNull();
    expect(readNetLogoHandoff("#section")).toBeNull();
  });

  it("keeps the return URL when the base64 is malformed", () => {
    expect(readNetLogoHandoff(fragmentOf("%%%not base64"))).toEqual({ metadata: {}, returnUrl });
  });

  it("keeps the return URL when the JSON is malformed", () => {
    const hash = fragmentOf(encodeBase64Url("{ name: "));
    expect(readNetLogoHandoff(hash)).toEqual({ metadata: {}, returnUrl });
  });

  it("keeps a partial payload and drops fields of the wrong type", () => {
    const payload = { name: "gis-tools", version: 12, contributors: "Ada", extra: "x" };
    const hash = fragmentOf(encodeBase64Url(JSON.stringify(payload)));
    expect(readNetLogoHandoff(hash)).toEqual({ metadata: { name: "gis-tools" }, returnUrl });
  });

  it("drops the contributors field when one entry is not a string", () => {
    const hash = fragmentOf(encodeBase64Url(JSON.stringify({ name: "gis-tools", contributors: ["Ada", 7] })));
    expect(readNetLogoHandoff(hash)).toEqual({ metadata: { name: "gis-tools" }, returnUrl });
  });

  it("reads a fragment that carries only metadata with no return URL", () => {
    const hash = fragmentOf(encodeBase64Url(JSON.stringify({ name: "gis-tools" })), null);
    expect(readNetLogoHandoff(hash)).toEqual({ metadata: { name: "gis-tools" }, returnUrl: null });
  });

  it("drops a return URL that is not allowed", () => {
    const hash = fragmentOf(encodeBase64Url("{}"), "https://evil.example/");
    expect(readNetLogoHandoff(hash)).toEqual({ metadata: {}, returnUrl: null });
  });
});

describe("hasHandoffContent", () => {
  it("is false for a handoff with no metadata and no return URL", () => {
    expect(hasHandoffContent({ metadata: {}, returnUrl: null })).toBe(false);
  });

  it.each([
    { metadata: { name: "gis-tools" }, returnUrl: null },
    { metadata: {}, returnUrl },
  ])("is true for %o", (handoff) => {
    expect(hasHandoffContent(handoff)).toBe(true);
  });
});

describe("isAllowedReturnUrl", () => {
  it.each(["http://127.0.0.1:9123/done", "http://localhost/", "http://localhost:65000/a?b=c"])(
    "allows %s",
    (url) => {
      expect(isAllowedReturnUrl(url)).toBe(true);
    },
  );

  it.each([
    "https://localhost/",
    "http://localhost.evil.com/",
    "http://127.0.0.1@evil.com/",
    "javascript:alert(1)",
    "netlogo://done",
    "file:///etc/passwd",
    "not a url",
  ])("refuses %s", (url) => {
    expect(isAllowedReturnUrl(url)).toBe(false);
  });
});

describe("handoff stash", () => {
  const handoff: NetLogoHandoff = { metadata: netLogoPayload, returnUrl };
  let storage: MemoryStorage;

  beforeEach(() => {
    storage = new MemoryStorage();
  });

  it("reads back what was stashed within the TTL", () => {
    stashHandoff(handoff, storage, 1_000);
    expect(readStashedHandoff(storage, 1_000 + submissionUi.handoff.stashTtlMs)).toEqual(handoff);
  });

  it("ignores an expired stash", () => {
    stashHandoff(handoff, storage, 1_000);
    expect(readStashedHandoff(storage, 1_001 + submissionUi.handoff.stashTtlMs)).toBeNull();
  });

  it("ignores a corrupt stash", () => {
    storage.setItem(submissionUi.handoff.stashKey, "{not json");
    expect(readStashedHandoff(storage, 0)).toBeNull();
  });

  it("returns null once cleared", () => {
    stashHandoff(handoff, storage, 1_000);
    clearStashedHandoff(storage);
    expect(readStashedHandoff(storage, 1_000)).toBeNull();
  });

  it.each(["1000", null, undefined])("ignores a stash whose stashedAt is %j", (stashedAt) => {
    storage.setItem(submissionUi.handoff.stashKey, JSON.stringify({ ...handoff, stashedAt }));
    expect(readStashedHandoff(storage, 1_000)).toBeNull();
  });

  it("drops a tampered return URL from the stash", () => {
    storage.setItem(
      submissionUi.handoff.stashKey,
      JSON.stringify({ metadata: netLogoPayload, returnUrl: "https://evil.example/", stashedAt: 1_000 }),
    );
    expect(readStashedHandoff(storage, 1_000)).toEqual({ metadata: netLogoPayload, returnUrl: null });
  });

  it("filters wrongly typed metadata fields read from the stash", () => {
    storage.setItem(
      submissionUi.handoff.stashKey,
      JSON.stringify({
        metadata: { name: "gis-tools", version: 12, contributors: "Ada", extra: "x" },
        returnUrl,
        stashedAt: 1_000,
      }),
    );
    expect(readStashedHandoff(storage, 1_000)).toEqual({ metadata: { name: "gis-tools" }, returnUrl });
  });

  it("ignores a stash that is not an object", () => {
    storage.setItem(submissionUi.handoff.stashKey, JSON.stringify([1_000]));
    expect(readStashedHandoff(storage, 1_000)).toBeNull();
  });

  it("ignores a stash written in the future", () => {
    stashHandoff(handoff, storage, 2_000);
    expect(readStashedHandoff(storage, 1_000)).toBeNull();
  });
});

describe("handoff stash on unusable storage", () => {
  const failingStorage = {
    getItem: () => {
      throw new DOMException("denied", "SecurityError");
    },
    setItem: () => {
      throw new DOMException("full", "QuotaExceededError");
    },
    removeItem: () => {
      throw new DOMException("denied", "SecurityError");
    },
  };

  it("reads nothing instead of throwing", () => {
    expect(readStashedHandoff(failingStorage, 0)).toBeNull();
  });

  it("skips the write and the clear instead of throwing", () => {
    expect(() => stashHandoff({ metadata: {}, returnUrl }, failingStorage, 0)).not.toThrow();
    expect(() => clearStashedHandoff(failingStorage)).not.toThrow();
  });
});

describe("takeHandoffForVisit", () => {
  const handoff: NetLogoHandoff = { metadata: { name: "gis-tools" }, returnUrl };
  let storage: MemoryStorage;

  beforeEach(() => {
    storage = new MemoryStorage();
    stashHandoff(handoff, storage);
  });

  it("returns the stash and keeps it for a visit with neither key", () => {
    expect(takeHandoffForVisit({ other: "x" }, storage)).toEqual(handoff);
    expect(readStashedHandoff(storage)).toEqual(handoff);
  });

  it.each([newVersionQueryKey, resubmitQueryKey])(
    "returns nothing and clears the stash when the query carries %s",
    (key) => {
      expect(takeHandoffForVisit({ [key]: "x" }, storage)).toBeNull();
      expect(readStashedHandoff(storage)).toBeNull();
    },
  );
});
