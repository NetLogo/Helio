import { describe, expect, it } from "vitest";
import { defineComponent, h, type PropType } from "vue";
import { mountSuspended } from "@nuxt/test-utils/runtime";
import Autocomplete from "~/components/shared/Autocomplete.vue";

type Item = { id: string };

const Harness = defineComponent({
  props: {
    open: { type: Boolean, default: true },
    pending: { type: Boolean, default: false },
    error: { type: null as unknown as PropType<unknown>, default: undefined },
    items: { type: Array as PropType<Item[]>, default: () => [] },
  },
  emits: ["select"],
  setup(props, { emit }) {
    return () =>
      h(
        Autocomplete as never,
        {
          open: props.open,
          pending: props.pending,
          error: props.error,
          items: props.items,
          itemKey: (item: Item) => item.id,
          label: "Results",
          onSelect: (item: Item) => emit("select", item),
        },
        {
          default: ({ inputAttrs }: { inputAttrs: Record<string, unknown> }) =>
            h("input", { ...inputAttrs, "data-testid": "field" }),
          item: ({ item }: { item: Item }) => h("a", { href: `/${item.id}`, "data-testid": "row" }, item.id),
          empty: () => h("p", { "data-testid": "none" }),
        },
      );
  },
});

const items = [{ id: "a" }, { id: "b" }, { id: "c" }];

async function mountOpen(props: Record<string, unknown> = {}) {
  return mountSuspended(Harness, { props: { items, ...props } });
}

async function press(wrapper: Awaited<ReturnType<typeof mountOpen>>, key: string) {
  await wrapper.get('[data-testid="field"]').trigger("keydown", { key });
}

function activeOption(wrapper: Awaited<ReturnType<typeof mountOpen>>) {
  return wrapper.get('[data-testid="field"]').attributes("aria-activedescendant");
}

function optionIds(wrapper: Awaited<ReturnType<typeof mountOpen>>) {
  return wrapper.findAll('[role="option"]').map((option) => option.attributes("id"));
}

describe("Autocomplete", { timeout: 30_000 }, () => {
  it("reports expanded while open and renders a listbox of options", async () => {
    const wrapper = await mountOpen();

    const field = wrapper.get('[data-testid="field"]');
    expect(field.attributes("role")).toBe("combobox");
    expect(field.attributes("aria-expanded")).toBe("true");
    expect(wrapper.get('[role="listbox"]').attributes("id")).toBe(field.attributes("aria-controls"));
    expect(wrapper.findAll('[role="option"]')).toHaveLength(items.length);
  });

  it("reports collapsed and renders no panel while closed", async () => {
    const wrapper = await mountOpen({ open: false });

    expect(wrapper.get('[data-testid="field"]').attributes("aria-expanded")).toBe("false");
    expect(wrapper.find('[data-testid="autocomplete-panel"]').exists()).toBe(false);
  });

  it("moves the active option with the arrows and stops at the ends", async () => {
    const wrapper = await mountOpen();
    const ids = optionIds(wrapper);
    expect(activeOption(wrapper)).toBeUndefined();

    await press(wrapper, "ArrowDown");
    expect(activeOption(wrapper)).toBe(ids[0]);
    await press(wrapper, "ArrowDown");
    await press(wrapper, "ArrowDown");
    await press(wrapper, "ArrowDown");
    expect(activeOption(wrapper)).toBe(ids[2]);
    expect(wrapper.findAll('[role="option"][aria-selected="true"]')).toHaveLength(1);

    await press(wrapper, "ArrowUp");
    expect(activeOption(wrapper)).toBe(ids[1]);
    await press(wrapper, "ArrowUp");
    await press(wrapper, "ArrowUp");
    expect(activeOption(wrapper)).toBeUndefined();
  });

  it("selects the active option on Enter and leaves Enter alone without one", async () => {
    const wrapper = await mountOpen();

    await press(wrapper, "Enter");
    expect(wrapper.emitted("select")).toBeUndefined();

    await press(wrapper, "ArrowDown");
    await press(wrapper, "ArrowDown");
    await press(wrapper, "Enter");
    expect(wrapper.emitted("select")).toEqual([[items[1]]]);
  });

  it("closes on Escape and reopens when the user types again", async () => {
    const wrapper = await mountOpen();

    await press(wrapper, "Escape");
    expect(wrapper.get('[data-testid="field"]').attributes("aria-expanded")).toBe("false");
    expect(wrapper.find('[role="option"]').exists()).toBe(false);

    await wrapper.get('[data-testid="field"]').setValue("x");
    expect(wrapper.get('[data-testid="field"]').attributes("aria-expanded")).toBe("true");
  });

  it("closes when a click lands outside", async () => {
    const wrapper = await mountOpen();

    document.body.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    document.body.click();
    await nextTick();

    expect(wrapper.get('[data-testid="field"]').attributes("aria-expanded")).toBe("false");
  });

  it("shows the empty slot when open with no items and nothing pending", async () => {
    const wrapper = await mountOpen({ items: [] });

    expect(wrapper.find('[data-testid="none"]').exists()).toBe(true);
    expect(wrapper.find('[role="option"]').exists()).toBe(false);
  });

  it("keeps the empty slot away while a request is pending", async () => {
    const wrapper = await mountOpen({ items: [], pending: true });

    expect(wrapper.find('[data-testid="none"]').exists()).toBe(false);
  });

  it("shows an alert instead of the empty slot after an error", async () => {
    const wrapper = await mountOpen({ items: [], error: new Error("boom") });

    expect(wrapper.find('[role="alert"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="none"]').exists()).toBe(false);
  });
});
