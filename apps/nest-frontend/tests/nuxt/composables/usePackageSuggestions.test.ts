import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises } from "@vue/test-utils";
import { defineComponent, h } from "vue";
import { mockNuxtImport, mountSuspended } from "@nuxt/test-utils/runtime";
import { usePackageSuggestions } from "~/composables/package/usePackageSuggestions";
import packageUi from "~/features/packages/package-ui.json";
import { apiResult, makeApiClientMock, type ApiClientMock } from "~~/tests/helpers/mockApi";

const { apiState } = vi.hoisted(() => ({
  apiState: { current: null as ApiClientMock | null },
}));

mockNuxtImport("useApi", () => () => apiState.current!.client);

const SuggestionsProbe = defineComponent({
  props: { text: { type: String, required: true } },
  setup(props) {
    const text = toRef(props, "text");
    const { suggestions, pending, error } = usePackageSuggestions(text);
    return () =>
      h("div", { "data-pending": String(pending.value), "data-error": String(Boolean(error.value)) }, [
        ...suggestions.value.map((item) => h("p", { "data-testid": "suggestion" }, item.name)),
      ]);
  },
});

function pageOf(...names: string[]) {
  return apiResult.ok({
    count: names.length,
    limit: 3,
    page: 0,
    data: names.map((name) => ({ name })),
  });
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => (resolve = done));
  return { promise, resolve };
}

function names(wrapper: Awaited<ReturnType<typeof mountProbe>>) {
  return wrapper.findAll('[data-testid="suggestion"]').map((node) => node.text());
}

async function mountProbe(text: string) {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  return mountSuspended(SuggestionsProbe, { props: { text } });
}

async function settleDebounce() {
  await vi.advanceTimersByTimeAsync(packageUi.searchDebounceMs + 1);
  await flushPromises();
}

beforeEach(() => {
  apiState.current = makeApiClientMock();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("usePackageSuggestions", () => {
  it("requests nothing for a blank query", async () => {
    const wrapper = await mountProbe("   ");

    await settleDebounce();
    await wrapper.setProps({ text: "" });
    await settleDebounce();

    expect(apiState.current!.GET).not.toHaveBeenCalled();
    expect(wrapper.get("div").attributes("data-pending")).toBe("false");
  });

  it("sends one request for rapid typing, after the debounce", async () => {
    apiState.current!.GET.mockResolvedValue(pageOf("gis-tools"));
    const wrapper = await mountProbe("");

    await wrapper.setProps({ text: "g" });
    await wrapper.setProps({ text: "gi" });
    await wrapper.setProps({ text: "gis" });
    expect(apiState.current!.GET).not.toHaveBeenCalled();
    expect(wrapper.get("div").attributes("data-pending")).toBe("true");
    await settleDebounce();

    expect(apiState.current!.GET).toHaveBeenCalledOnce();
    expect(apiState.current!.GET.mock.calls[0]![1].params.query).toMatchObject({
      keyword: "gis",
      page: 0,
    });
    expect(names(wrapper)).toEqual(["gis-tools"]);
    expect(wrapper.get("div").attributes("data-pending")).toBe("false");
  });

  it("keeps the newest answer when an older request settles last", async () => {
    const slow = deferred<ReturnType<typeof pageOf>>();
    apiState.current!.GET.mockReturnValueOnce(slow.promise).mockResolvedValueOnce(pageOf("gis-tools"));
    const wrapper = await mountProbe("");
    await wrapper.setProps({ text: "gi" });
    await settleDebounce();

    await wrapper.setProps({ text: "gis" });
    await settleDebounce();
    slow.resolve(pageOf("giraffe"));
    await flushPromises();

    expect(names(wrapper)).toEqual(["gis-tools"]);
  });

  it("surfaces a failed request as an error with no suggestions", async () => {
    apiState.current!.GET.mockResolvedValueOnce(pageOf("gis-tools"));
    apiState.current!.GET.mockResolvedValueOnce(apiResult.err(500));
    const wrapper = await mountProbe("");
    await wrapper.setProps({ text: "gi" });
    await settleDebounce();
    expect(names(wrapper)).toEqual(["gis-tools"]);

    await wrapper.setProps({ text: "gis" });
    await settleDebounce();

    expect(wrapper.get("div").attributes("data-error")).toBe("true");
    expect(names(wrapper)).toEqual([]);
    expect(wrapper.get("div").attributes("data-pending")).toBe("false");
  });

  it("clears the suggestions when the query becomes blank", async () => {
    apiState.current!.GET.mockResolvedValue(pageOf("gis-tools"));
    const wrapper = await mountProbe("");
    await wrapper.setProps({ text: "gis" });
    await settleDebounce();
    expect(names(wrapper)).toEqual(["gis-tools"]);

    await wrapper.setProps({ text: "" });

    expect(names(wrapper)).toEqual([]);
  });
});
