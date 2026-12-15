import { describe, expect, it } from "vitest";
import { defineComponent, h, ref } from "vue";
import { mountSuspended } from "@nuxt/test-utils/runtime";
import SearchBar from "~/components/shared/SearchBar.vue";

const Host = defineComponent({
  setup() {
    const bar = ref<{ focus: () => void } | null>(null);
    return () => [
      h(SearchBar, { ref: bar, ...props }),
      h("button", { type: "button", "data-testid": "focus-bar", onClick: () => bar.value?.focus() }),
    ];
  },
});

const props = { placeholder: "Search", submitLabel: "Go", modelValue: "" };

describe("SearchBar", { timeout: 30_000 }, () => {
  it("emits the typed text through v-model", async () => {
    const wrapper = await mountSuspended(SearchBar, { props });

    await wrapper.find("input").setValue("gis");

    expect(wrapper.emitted("update:modelValue")?.at(-1)).toEqual(["gis"]);
  });

  it("emits submit from the form and from the submit button", async () => {
    const wrapper = await mountSuspended(SearchBar, { props });

    await wrapper.find("form").trigger("submit");
    await wrapper.get('[data-testid="search-submit"]').trigger("click");

    expect(wrapper.emitted("submit")?.length).toBeGreaterThanOrEqual(1);
  });

  it("focuses its input through the exposed method", async () => {
    const wrapper = await mountSuspended(Host, { attachTo: document.body });

    await wrapper.get('[data-testid="focus-bar"]').trigger("click");

    expect(document.activeElement).toBe(wrapper.find("input").element);
    wrapper.unmount();
  });

  it("puts passed attributes on the input", async () => {
    const wrapper = await mountSuspended(SearchBar, {
      props,
      attrs: { role: "combobox", "aria-expanded": "true" },
    });

    expect(wrapper.find("input").attributes("role")).toBe("combobox");
    expect(wrapper.find("input").attributes("aria-expanded")).toBe("true");
  });

  it("passes a keydown listener to the input", async () => {
    let seen = "";
    const wrapper = await mountSuspended(SearchBar, {
      props,
      attrs: { onKeydown: (event: KeyboardEvent) => (seen = event.key) },
    });

    await wrapper.find("input").trigger("keydown", { key: "ArrowDown" });

    expect(seen).toBe("ArrowDown");
  });
});
