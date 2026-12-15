import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises } from "@vue/test-utils";
import { defineComponent, h } from "vue";
import { mockNuxtImport, mountSuspended } from "@nuxt/test-utils/runtime";
import { usePackageAvailability, type AvailabilityHint } from "~/composables/submission/usePackageAvailability";
import submitForm from "~/features/submissions/submit-form.json";
import { apiResult, makeApiClientMock, type ApiClientMock } from "~~/tests/helpers/mockApi";

const { apiState } = vi.hoisted(() => ({
  apiState: { current: null as ApiClientMock | null },
}));

mockNuxtImport("useApi", () => () => apiState.current!.client);

const AvailabilityProbe = defineComponent({
  props: { name: { type: String, required: true }, version: { type: String, required: true } },
  setup(props) {
    const { nameHint, versionHint } = usePackageAvailability(
      () => props.name,
      () => props.version,
    );
    const describeHint = (id: string, hint: AvailabilityHint | undefined) =>
      hint
        ? [
            h("li", {
              "data-testid": id,
              "data-class": hint.class,
              "data-blocking": String(hint.blocking),
              "data-link": hint.link?.to ?? "",
            }),
          ]
        : [];
    return () =>
      h("ul", [
        ...describeHint("name-hint", nameHint.value),
        ...describeHint("version-hint", versionHint.value),
      ]);
  },
});

function hintOf(wrapper: Awaited<ReturnType<typeof mountHint>>, id: string) {
  return wrapper.get(`[data-testid="${id}"]`);
}

function answer(result: { name: string; version?: string }) {
  apiState.current!.GET.mockResolvedValue(apiResult.ok(result));
}

async function mountHint(name: string, version: string) {
  const wrapper = await mountSuspended(AvailabilityProbe, { props: { name, version } });
  await vi.waitFor(() => expect(wrapper.find("li").exists()).toBe(true));
  return wrapper;
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => (resolve = done));
  return { promise, resolve };
}

async function mountWithFakeTimers(name: string, version: string) {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  const wrapper = await mountSuspended(AvailabilityProbe, { props: { name, version } });
  await settleDebounce();
  return wrapper;
}

async function settleDebounce() {
  await vi.advanceTimersByTimeAsync(submitForm.availabilityDebounceMs + 1);
  await flushPromises();
}

beforeEach(() => {
  apiState.current = makeApiClientMock();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("usePackageAvailability", () => {
  it("shows a free name and a free version", async () => {
    answer({ name: "available", version: "free" });

    const wrapper = await mountHint("gis-tools", "1.0.0");

    expect(hintOf(wrapper, "name-hint").attributes("data-blocking")).toBe("false");
    expect(hintOf(wrapper, "name-hint").attributes("data-link")).toBe("");
    expect(hintOf(wrapper, "version-hint").attributes("data-blocking")).toBe("false");
  });

  it("tells the owner the submission is a new version", async () => {
    answer({ name: "owned", version: "free" });

    const wrapper = await mountHint("gis-tools", "1.1.0");

    expect(hintOf(wrapper, "name-hint").attributes("data-blocking")).toBe("false");
    expect(hintOf(wrapper, "version-hint").attributes("data-blocking")).toBe("false");
  });

  it("shows a name taken by another user with a link to the package", async () => {
    answer({ name: "taken" });

    const wrapper = await mountHint("gis-tools", "");

    expect(hintOf(wrapper, "name-hint").attributes("data-blocking")).toBe("true");
    expect(hintOf(wrapper, "name-hint").attributes("data-link")).toBe("/packages/gis-tools");
    expect(wrapper.find('[data-testid="version-hint"]').exists()).toBe(false);
  });

  it("shows a version that already exists", async () => {
    answer({ name: "owned", version: "taken" });

    const wrapper = await mountHint("gis-tools", "1.0.0");

    expect(hintOf(wrapper, "version-hint").attributes("data-blocking")).toBe("true");
    expect(hintOf(wrapper, "version-hint").attributes("data-link")).toBe("/packages/gis-tools");
  });

  it("sends no version the version rule refuses", async () => {
    answer({ name: "available" });

    await mountHint("gis-tools", "one");

    const [, options] = apiState.current!.GET.mock.calls[0]!;
    expect(options.params).toEqual({ path: { name: "gis-tools" }, query: { version: undefined } });
  });

  it("checks nothing for a name the name rule refuses", async () => {
    answer({ name: "available" });

    const wrapper = await mountWithFakeTimers("Bad Name", "1.0.0");

    expect(apiState.current!.GET).not.toHaveBeenCalled();
    expect(wrapper.find("li").exists()).toBe(false);
  });

  it("checks once after the input settles", async () => {
    answer({ name: "available", version: "free" });
    const wrapper = await mountSuspended(AvailabilityProbe, {
      props: { name: "g", version: "" },
    });

    await wrapper.setProps({ name: "gi" });
    await wrapper.setProps({ name: "gis" });
    await vi.waitFor(() => expect(wrapper.find("li").exists()).toBe(true));

    expect(apiState.current!.GET).toHaveBeenCalledTimes(1);
    expect(apiState.current!.GET.mock.calls[0]![1].params.path.name).toBe("gis");
  });

  it("drops a response that arrives after the version changed", async () => {
    const slow = deferred<ReturnType<typeof apiResult.ok>>();
    apiState.current!.GET.mockReturnValueOnce(slow.promise);
    const wrapper = await mountWithFakeTimers("gis-tools", "1.0.0");

    await wrapper.setProps({ version: "1.0.1" });
    slow.resolve(apiResult.ok({ name: "taken", version: "taken" }));
    await flushPromises();

    expect(wrapper.find("li").exists()).toBe(false);
  });

  it("keeps the newest answer when an older request settles last", async () => {
    const slow = deferred<ReturnType<typeof apiResult.ok>>();
    apiState.current!.GET.mockReturnValueOnce(slow.promise).mockResolvedValueOnce(
      apiResult.ok({ name: "available" }),
    );
    const wrapper = await mountWithFakeTimers("gis-tools", "");

    await wrapper.setProps({ name: "gis-tools-2" });
    await settleDebounce();
    slow.resolve(apiResult.ok({ name: "taken" }));
    await flushPromises();

    expect(hintOf(wrapper, "name-hint").attributes("data-blocking")).toBe("false");
  });

  it("shows no hint when the lookup fails", async () => {
    apiState.current!.GET.mockResolvedValue(apiResult.err(500));

    const wrapper = await mountWithFakeTimers("gis-tools", "1.0.0");

    expect(apiState.current!.GET).toHaveBeenCalledOnce();
    expect(wrapper.find("li").exists()).toBe(false);
  });

  it("clears the earlier hints when a later lookup fails", async () => {
    apiState.current!.GET.mockResolvedValueOnce(apiResult.ok({ name: "owned", version: "free" }));
    apiState.current!.GET.mockResolvedValueOnce(apiResult.err(500));
    const wrapper = await mountWithFakeTimers("gis-tools", "1.0.0");
    expect(wrapper.findAll("li")).toHaveLength(2);

    await wrapper.setProps({ version: "1.1.0" });
    await settleDebounce();

    expect(wrapper.find("li").exists()).toBe(false);
  });

  it("hides the name hint as soon as the name no longer matches the checked one", async () => {
    answer({ name: "taken" });
    const wrapper = await mountWithFakeTimers("gis-tools", "");
    expect(wrapper.find('[data-testid="name-hint"]').exists()).toBe(true);

    await wrapper.setProps({ name: "gis-tool" });

    expect(wrapper.find('[data-testid="name-hint"]').exists()).toBe(false);
  });

  it("hides the version hint while the version differs from the checked one", async () => {
    answer({ name: "owned", version: "taken" });
    const wrapper = await mountWithFakeTimers("gis-tools", "1.0.0");
    expect(wrapper.find('[data-testid="version-hint"]').exists()).toBe(true);

    await wrapper.setProps({ version: "1.0.1" });

    expect(wrapper.find('[data-testid="version-hint"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="name-hint"]').exists()).toBe(true);
  });
});
