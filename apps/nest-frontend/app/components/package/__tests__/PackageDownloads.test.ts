import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises } from "@vue/test-utils";
import { mountSuspended } from "@nuxt/test-utils/runtime";
import PackageDownloads from "~/components/package/PackageDownloads.vue";

const props = {
  name: "flocking-tools",
  version: "1.2.0",
  bundleUrl: "https://cdn.example.com/packages/abc123",
};

describe("PackageDownloads", () => {
  it("points the bundle link at the response URL with a name-version.zip file name", async () => {
    const wrapper = await mountSuspended(PackageDownloads, { props });
    const bundle = wrapper.get('[data-testid="download-bundle"]');
    expect(bundle.attributes("href")).toBe(props.bundleUrl);
    expect(bundle.attributes("download")).toBe("flocking-tools-1.2.0.zip");
  });

  it("views the library in NetLogo through a deep link only when installable", async () => {
    const installable = await mountSuspended(PackageDownloads, { props: { ...props, installable: true } });
    const link = installable.get('[data-testid="view-netlogo"]');
    expect(link.attributes("href")).toBe("netlogo://desktop/libraries/view/flocking-tools");
    expect(link.attributes("download")).toBeUndefined();
    expect(link.get('[aria-hidden="true"]').attributes("aria-hidden")).toBe("true");

    const bundleOnly = await mountSuspended(PackageDownloads, { props });
    expect(bundleOnly.find('[data-testid="view-netlogo"]').exists()).toBe(false);
  });

  it("copies the bundle URL and offers no copy for the NetLogo link", async () => {
    const wrapper = await mountSuspended(PackageDownloads, { props: { ...props, installable: true } });
    const labelBefore = wrapper.get('[data-testid="copy-bundle"]').attributes("aria-label");
    await wrapper.get('[data-testid="copy-bundle"]').trigger("click");

    await vi.waitFor(async () => expect(await navigator.clipboard.readText()).toBe(props.bundleUrl));
    await vi.waitFor(() =>
      expect(wrapper.get('[data-testid="copy-bundle"]').attributes("aria-label")).not.toBe(labelBefore),
    );
    expect(wrapper.find('[data-testid="copy-netlogo"]').exists()).toBe(false);
  });
});

describe("PackageDownloads saving", () => {
  const savedAnchors: Array<{ href: string; download: string }> = [];
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    savedAnchors.length = 0;
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:bundle");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      savedAnchors.push({ href: this.href, download: this.download });
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("saves the fetched bundle under its package name", async () => {
    fetchMock.mockResolvedValue(new Response(new Blob(["zip"]), { status: 200 }));
    const assign = vi.spyOn(window.location, "assign").mockImplementation(() => {});
    const wrapper = await mountSuspended(PackageDownloads, { props });

    await wrapper.get('[data-testid="download-bundle"]').trigger("click", { button: 0 });
    await flushPromises();

    expect(fetchMock).toHaveBeenCalledWith(props.bundleUrl);
    expect(savedAnchors).toEqual([{ href: "blob:bundle", download: "flocking-tools-1.2.0.zip" }]);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:bundle");
    expect(assign).not.toHaveBeenCalled();
  });

  it("falls back to the plain link when the store refuses the fetch", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 403 }));
    const assign = vi.spyOn(window.location, "assign").mockImplementation(() => {});
    const wrapper = await mountSuspended(PackageDownloads, { props });

    await wrapper.get('[data-testid="download-bundle"]').trigger("click", { button: 0 });
    await flushPromises();

    expect(savedAnchors).toEqual([]);
    expect(assign).toHaveBeenCalledWith(props.bundleUrl);
  });

  it("falls back to the plain link when the fetch cannot reach the store", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
    const assign = vi.spyOn(window.location, "assign").mockImplementation(() => {});
    const wrapper = await mountSuspended(PackageDownloads, { props });

    await wrapper.get('[data-testid="download-bundle"]').trigger("click", { button: 0 });
    await flushPromises();

    expect(savedAnchors).toEqual([]);
    expect(assign).toHaveBeenCalledWith(props.bundleUrl);
  });

  it("leaves modified clicks to the browser", async () => {
    const wrapper = await mountSuspended(PackageDownloads, { props });

    await wrapper.get('[data-testid="download-bundle"]').trigger("click", { button: 0, metaKey: true });
    await flushPromises();

    expect(fetchMock).not.toHaveBeenCalled();
  });
});
