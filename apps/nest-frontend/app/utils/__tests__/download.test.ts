import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DownloadFailedError, saveUrlAs } from "~/utils/download";

type AnchorLike = { href: string; download: string; click: () => void };

function stubBrowser(options: { clickThrows?: boolean } = {}) {
  const anchor: AnchorLike = {
    href: "",
    download: "",
    click: vi.fn(() => {
      if (options.clickThrows) throw new Error("click blocked");
    }),
  };
  const revoke = vi.fn();
  vi.stubGlobal("document", { createElement: vi.fn(() => anchor) });
  vi.stubGlobal("URL", { createObjectURL: vi.fn(() => "blob:bundle"), revokeObjectURL: revoke });
  return { anchor, revoke };
}

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response("zip-bytes", { status: 200 })),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("saveUrlAs", () => {
  it("clicks an anchor that points at the downloaded blob and carries the file name", async () => {
    const { anchor, revoke } = stubBrowser();

    await saveUrlAs("https://store.example/abc", "gis-tools-1.0.0.zip");

    expect(anchor.href).toBe("blob:bundle");
    expect(anchor.download).toBe("gis-tools-1.0.0.zip");
    expect(anchor.click).toHaveBeenCalledOnce();
    expect(revoke).toHaveBeenCalledWith("blob:bundle");
  });

  it("throws a DownloadFailedError with the status and never builds a blob URL", async () => {
    const { anchor, revoke } = stubBrowser();
    vi.stubGlobal("fetch", vi.fn(async () => new Response("nope", { status: 404 })));

    const failure = await saveUrlAs("https://store.example/abc", "x.zip").catch((error) => error);

    expect(failure).toBeInstanceOf(DownloadFailedError);
    expect(failure.status).toBe(404);
    expect(anchor.click).not.toHaveBeenCalled();
    expect(revoke).not.toHaveBeenCalled();
  });

  it("revokes the blob URL even when the click throws", async () => {
    const { revoke } = stubBrowser({ clickThrows: true });

    await expect(saveUrlAs("https://store.example/abc", "x.zip")).rejects.toThrow("click blocked");

    expect(revoke).toHaveBeenCalledWith("blob:bundle");
  });
});
