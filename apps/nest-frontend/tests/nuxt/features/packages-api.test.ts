import { afterEach, describe, expect, it, vi } from "vitest";
import {
  checkPublishable,
  fetchPackage,
  fetchPackages,
  fetchPackageSuggestions,
  fetchPackageVersion,
  unpublishPackageVersion,
} from "~/features/packages/api";
import { jsonResponse, stubApiFetch } from "~~/tests/helpers/mockApi";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("fetchPackageSuggestions", () => {
  it("asks for the first page of a keyword with fewer rows than the list", async () => {
    const api = await stubApiFetch(() => jsonResponse({ count: 0, limit: 3, page: 0, data: [] }));

    await fetchPackageSuggestions("turtle");
    const suggestionLimit = Number(new URL(api.lastRequest().url).searchParams.get("limit"));
    await fetchPackages(0, "turtle");
    const listLimit = Number(new URL(api.lastRequest().url).searchParams.get("limit"));

    const url = new URL(api.fetchMock.mock.calls[0]![0].url);
    expect(url.searchParams.get("page")).toBe("0");
    expect(url.searchParams.get("keyword")).toBe("turtle");
    expect(suggestionLimit).toBeGreaterThan(0);
    expect(suggestionLimit).toBeLessThan(listLimit);
  });
});

describe("fetchPackages", () => {
  it("requests the page and keyword with a positive page limit", async () => {
    const api = await stubApiFetch(() => jsonResponse({ count: 0, limit: 20, page: 2, data: [] }));

    await fetchPackages(2, "turtle");

    const url = new URL(api.lastRequest().url);
    expect(url.pathname).toBe("/api/v1/packages");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("keyword")).toBe("turtle");
    expect(Number(url.searchParams.get("limit"))).toBeGreaterThan(0);
  });

  it("leaves the keyword out when none is given", async () => {
    const api = await stubApiFetch(() => jsonResponse({ count: 0, limit: 20, page: 0, data: [] }));

    await fetchPackages(0);

    expect(new URL(api.lastRequest().url).searchParams.has("keyword")).toBe(false);
  });

  it("returns the page of the response", async () => {
    const page = { count: 1, limit: 20, page: 0, data: [{ name: "gis-tools" }] };
    await stubApiFetch(() => jsonResponse(page));

    await expect(fetchPackages(0)).resolves.toEqual(page);
  });

  it("rejects with the response status of a failed request", async () => {
    await stubApiFetch(() => jsonResponse({ message: "Database down" }, 500));

    await expect(fetchPackages(0)).rejects.toMatchObject({ statusCode: 500 });
  });
});

describe("fetchPackage and fetchPackageVersion", () => {
  it("requests the package by name", async () => {
    const api = await stubApiFetch(() => jsonResponse({ name: "gis-tools" }));

    await expect(fetchPackage("gis-tools")).resolves.toEqual({ name: "gis-tools" });

    expect(new URL(api.lastRequest().url).pathname).toBe("/api/v1/packages/gis-tools");
  });

  it("rejects with 404 for a missing package", async () => {
    await stubApiFetch(() => jsonResponse({ message: "Package missing not found" }, 404));

    await expect(fetchPackage("missing")).rejects.toMatchObject({ statusCode: 404 });
  });

  it("requests the version endpoint of the package", async () => {
    const api = await stubApiFetch(() => jsonResponse({ version: "1.0.0" }));

    await fetchPackageVersion("gis-tools", "1.0.0");

    const { pathname } = new URL(api.lastRequest().url);
    expect(pathname).toBe("/api/v1/packages/gis-tools/versions/1.0.0");
  });
});

describe("unpublishPackageVersion", () => {
  it("posts to the unpublish endpoint and resolves without a body", async () => {
    const api = await stubApiFetch(() => new Response(null, { status: 204 }));

    await expect(unpublishPackageVersion("gis-tools", "1.0.0")).resolves.toBeUndefined();

    expect(api.lastRequest().method).toBe("POST");
    expect(new URL(api.lastRequest().url).pathname).toBe(
      "/api/v1/packages/gis-tools/versions/1.0.0/unpublish",
    );
  });

  it("rejects with the status when the backend refuses", async () => {
    await stubApiFetch(() => jsonResponse({ message: "Not the owner" }, 403));

    await expect(unpublishPackageVersion("gis-tools", "1.0.0")).rejects.toMatchObject({
      statusCode: 403,
    });
  });
});

describe("checkPublishable", () => {
  it("sends the version as a query parameter when given", async () => {
    const api = await stubApiFetch(() => jsonResponse({ name: "owned", version: "free" }));

    await expect(checkPublishable("gis-tools", "1.1.0")).resolves.toEqual({
      name: "owned",
      version: "free",
    });

    const url = new URL(api.lastRequest().url);
    expect(url.pathname).toBe("/api/v1/me/publishable/gis-tools");
    expect(url.searchParams.get("version")).toBe("1.1.0");
  });

  it("omits the version parameter when none is given", async () => {
    const api = await stubApiFetch(() => jsonResponse({ name: "available" }));

    await checkPublishable("gis-tools");

    expect(new URL(api.lastRequest().url).searchParams.has("version")).toBe(false);
  });
});
