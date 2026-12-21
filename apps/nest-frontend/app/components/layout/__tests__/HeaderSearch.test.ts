import { beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises } from "@vue/test-utils";
import { mockNuxtImport, mountSuspended } from "@nuxt/test-utils/runtime";
import HeaderSearch from "~/components/layout/HeaderSearch.vue";
import packageUi from "~/features/packages/package-ui.json";
import { apiResult, makeApiClientMock, type ApiClientMock } from "~~/tests/helpers/mockApi";

const { apiState } = vi.hoisted(() => ({
  apiState: { current: null as ApiClientMock | null },
}));

mockNuxtImport("useApi", () => () => apiState.current!.client);

function suggest(...names: string[]) {
  apiState.current!.GET.mockResolvedValue(
    apiResult.ok({
      count: names.length,
      limit: 3,
      page: 0,
      data: names.map((name) => ({
        name,
        displayName: name,
        shortDescription: `About ${name}`,
        author: { id: "author-1", name: "Ada" },
        downloads30d: 0,
        versions: ["1.0.0"],
        publishedAt: "2026-11-02T10:00:00.000Z",
      })),
    }),
  );
}

async function typeAndSettle(wrapper: Awaited<ReturnType<typeof mountSuspended>>, text: string) {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  try {
    await wrapper.find("input").setValue(text);
    await vi.advanceTimersByTimeAsync(packageUi.searchDebounceMs + 1);
    await flushPromises();
  } finally {
    vi.useRealTimers();
  }
}

function expanded(wrapper: Awaited<ReturnType<typeof mountSuspended>>) {
  return wrapper.find("input").attributes("aria-expanded");
}

beforeEach(() => {
  apiState.current = makeApiClientMock();
  suggest();
});

describe("HeaderSearch", { timeout: 30_000 }, () => {
  it("shows the keyword of the package list", async () => {
    const wrapper = await mountSuspended(HeaderSearch, { route: "/packages?q=gis" });

    expect((wrapper.find("input").element as HTMLInputElement).value).toBe("gis");
  });

  it("writes the typed keyword to ?q= and drops ?page= on the package list", async () => {
    const router = useRouter();
    const wrapper = await mountSuspended(HeaderSearch, { route: "/packages?page=2" });

    await wrapper.find("input").setValue("turtle");

    await vi.waitFor(() => expect(router.currentRoute.value.fullPath).toBe("/packages?q=turtle"));
  });

  it("leaves other pages alone until the search is submitted", async () => {
    const router = useRouter();
    const wrapper = await mountSuspended(HeaderSearch, { route: "/packages/gis-tools" });

    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      await wrapper.find("input").setValue("csv");
      await vi.advanceTimersByTimeAsync(packageUi.searchDebounceMs + 1);
    } finally {
      vi.useRealTimers();
    }
    expect(router.currentRoute.value.path).toBe("/packages/gis-tools");

    await wrapper.find("form").trigger("submit");
    await vi.waitFor(() => expect(router.currentRoute.value.fullPath).toBe("/packages?q=csv"));
  });

  describe("suggestions", () => {
    it("stays closed on the package list even with text", async () => {
      suggest("gis-tools");
      const wrapper = await mountSuspended(HeaderSearch, { route: "/packages?q=gis" });

      await typeAndSettle(wrapper, "gis-t");

      expect(expanded(wrapper)).toBe("false");
      expect(wrapper.find('[data-testid="search-suggestion"]').exists()).toBe(false);
    });

    it("opens with the suggestions on other pages once there is text", async () => {
      suggest("gis-tools", "gis-extras");
      const wrapper = await mountSuspended(HeaderSearch, { route: "/packages/other-tools" });
      expect(expanded(wrapper)).toBe("false");

      await typeAndSettle(wrapper, "gis");

      expect(expanded(wrapper)).toBe("true");
      expect(wrapper.findAll('[data-testid="search-suggestion"]')).toHaveLength(2);
    });

    it("stays closed for blank text", async () => {
      const wrapper = await mountSuspended(HeaderSearch, { route: "/packages/other-tools" });

      await typeAndSettle(wrapper, "   ");

      expect(expanded(wrapper)).toBe("false");
      expect(apiState.current!.GET).not.toHaveBeenCalled();
    });

    it("shows the empty state when nothing matches", async () => {
      const wrapper = await mountSuspended(HeaderSearch, { route: "/packages/other-tools" });

      await typeAndSettle(wrapper, "zzz");

      expect(wrapper.find('[data-testid="search-suggestions-empty"]').exists()).toBe(true);
    });

    it("submits the search on Enter without an active option", async () => {
      suggest("gis-tools");
      const router = useRouter();
      const wrapper = await mountSuspended(HeaderSearch, { route: "/packages/other-tools" });
      await typeAndSettle(wrapper, "gis");

      await wrapper.find("input").trigger("keydown", { key: "Enter" });
      await wrapper.find("form").trigger("submit");

      await vi.waitFor(() => expect(router.currentRoute.value.fullPath).toBe("/packages?q=gis"));
    });

    it("opens the active suggestion on Enter and closes afterwards", async () => {
      suggest("gis-tools", "gis-extras");
      const router = useRouter();
      const wrapper = await mountSuspended(HeaderSearch, { route: "/packages/other-tools" });
      await typeAndSettle(wrapper, "gis");

      await wrapper.find("input").trigger("keydown", { key: "ArrowDown" });
      await wrapper.find("input").trigger("keydown", { key: "ArrowDown" });
      await wrapper.find("input").trigger("keydown", { key: "Enter" });

      await vi.waitFor(() => expect(router.currentRoute.value.path).toBe("/packages/gis-extras"));
      expect(expanded(wrapper)).toBe("false");
    });

    it("closes when the route changes", async () => {
      suggest("gis-tools");
      const router = useRouter();
      const wrapper = await mountSuspended(HeaderSearch, { route: "/packages/other-tools" });
      await typeAndSettle(wrapper, "gis");
      expect(expanded(wrapper)).toBe("true");

      await router.push("/packages/gis-tools");

      await vi.waitFor(() => expect(expanded(wrapper)).toBe("false"));
    });
  });
});
