import { describe, expect, it, vi } from "vitest";
import { useQueryPage } from "~/composables/route/useQueryPage";

describe("useQueryPage", () => {
  it("reads the one based page from the url", async () => {
    await navigateTo("/packages?page=3");

    expect(useQueryPage().value).toBe(3);
  });

  it.each(["/packages", "/packages?page=0", "/packages?page=-2", "/packages?page=abc"])(
    "falls back to the first page for %s",
    async (path) => {
      await navigateTo(path);

      expect(useQueryPage().value).toBe(1);
    },
  );

  it("writes a later page and keeps the other query params", async () => {
    await navigateTo("/packages?q=gis");

    useQueryPage().value = 4;

    await vi.waitFor(() => expect(useRoute().query).toEqual({ q: "gis", page: "4" }));
  });

  it("drops the page from the url when going back to the first page", async () => {
    await navigateTo("/packages?q=gis&page=4");

    useQueryPage().value = 1;

    await vi.waitFor(() => expect(useRoute().query).toEqual({ q: "gis" }));
  });
});
