import { useQueryClient } from "@tanstack/vue-query";
import { flushPromises } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { mockNuxtImport, mountSuspended } from "@nuxt/test-utils/runtime";
import PackagesPage from "~/pages/packages/index.vue";
import packageRules from "~/features/packages/package-rules.json";
import { apiResult, makeApiClientMock, type ApiClientMock } from "~~/tests/helpers/mockApi";

const { apiState } = vi.hoisted(() => ({
  apiState: { current: null as ApiClientMock | null },
}));

mockNuxtImport("useApi", () => () => apiState.current!.client);

function respondWith(data: unknown[], count = data.length) {
  apiState.current!.GET.mockImplementation((_path, options) =>
    Promise.resolve(
      apiResult.ok({ count, limit: packageRules.pageLimit, page: options.params.query.page, data }),
    ),
  );
}

function lastQuery() {
  return apiState.current!.GET.mock.lastCall?.[1].params.query;
}

const onePackage = {
  name: "gis-tools",
  displayName: "GIS Tools",
  shortDescription: "Read shapefiles into patches.",
  author: { id: "author-1", name: "Ada" },
  downloads30d: 0,
  versions: ["1.0.0"],
  publishedAt: "2026-11-02T10:00:00.000Z",
};

beforeEach(() => {
  apiState.current = makeApiClientMock();
  useNuxtApp().vueApp.runWithContext(() => useQueryClient().clear());
});

describe("packages list page", { timeout: 30_000 }, () => {
  it("reuses the first page when returning from a search", async () => {
    respondWith([onePackage]);
    const first = await mountSuspended(PackagesPage, { route: "/packages" });
    await vi.waitFor(() => expect(first.text()).toContain("gis-tools"));
    first.unmount();

    respondWith([]);
    const search = await mountSuspended(PackagesPage, { route: "/packages?q=zzz" });
    await vi.waitFor(() => expect(search.find('[data-testid="packages-no-matches"]').exists()).toBe(true));
    search.unmount();

    const back = await mountSuspended(PackagesPage, { route: "/packages" });
    await flushPromises();
    expect(back.text()).toContain("gis-tools");
    expect(apiState.current!.GET).toHaveBeenCalledTimes(2);
    back.unmount();
  });

  it("refreshes the landing page on a return visit after five minutes", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      respondWith([onePackage]);
      const first = await mountSuspended(PackagesPage, { route: "/packages" });
      await vi.waitFor(() => expect(first.text()).toContain("gis-tools"));
      first.unmount();

      vi.setSystemTime(Date.now() + 5 * 60 * 1000);
      respondWith([]);
      const back = await mountSuspended(PackagesPage, { route: "/packages" });
      await vi.waitFor(() => expect(back.find('[data-testid="packages-empty"]').exists()).toBe(true));
      expect(apiState.current!.GET).toHaveBeenCalledTimes(2);
      back.unmount();
    } finally {
      vi.useRealTimers();
    }
  });

  it("maps ?q= to the keyword and the 1 based ?page= to the 0 based page", async () => {
    respondWith([onePackage], 50);

    const wrapper = await mountSuspended(PackagesPage, { route: "/packages?q=gis&page=3" });

    await vi.waitFor(() => expect(wrapper.text()).toContain("gis-tools"));
    expect(lastQuery()).toEqual({ limit: packageRules.pageLimit, page: 2, keyword: "gis" });
  });

  it("asks for the first page without a keyword when the query is empty", async () => {
    respondWith([onePackage]);

    const wrapper = await mountSuspended(PackagesPage, { route: "/packages" });

    await vi.waitFor(() => expect(wrapper.text()).toContain("gis-tools"));
    expect(lastQuery()).toEqual({ limit: packageRules.pageLimit, page: 0, keyword: undefined });
  });

  it("passes a keyword with % through unescaped", async () => {
    respondWith([]);

    await mountSuspended(PackagesPage, { route: "/packages?q=50%25" });

    await vi.waitFor(() => expect(lastQuery()?.keyword).toBe("50%"));
  });

  it("shows the empty state when nothing is published", async () => {
    respondWith([]);

    const wrapper = await mountSuspended(PackagesPage, { route: "/packages" });

    await vi.waitFor(() => expect(wrapper.find('[data-testid="packages-empty"]').exists()).toBe(true));
  });

  it("names the keyword when a search matches nothing", async () => {
    respondWith([]);

    const wrapper = await mountSuspended(PackagesPage, { route: "/packages?q=zzz" });

    await vi.waitFor(() => expect(wrapper.get('[data-testid="packages-no-matches"]').text()).toContain("zzz"));
  });

  it("shows a failed load as neither rows nor an empty list", async () => {
    apiState.current!.GET.mockResolvedValue(apiResult.err(500, "Boom"));

    const wrapper = await mountSuspended(PackagesPage, { route: "/packages" });
    await flushPromises();

    expect(wrapper.find('[data-testid="packages-empty"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="packages-no-matches"]').exists()).toBe(false);
    expect(wrapper.find('a[href^="/packages/"]').exists()).toBe(false);
  });

  it("moves to the chosen page in the URL and keeps the keyword", async () => {
    respondWith([onePackage], packageRules.pageLimit * 3);
    const wrapper = await mountSuspended(PackagesPage, { route: "/packages?q=gis" });
    await vi.waitFor(() => expect(wrapper.find("nav").exists()).toBe(true));

    const pageTwo = wrapper.findAll("nav button").find((button) => button.text() === "2");
    await pageTwo!.trigger("click");

    await vi.waitFor(() =>
      expect(useRouter().currentRoute.value.query).toEqual({ q: "gis", page: "2" }),
    );
  });
});
