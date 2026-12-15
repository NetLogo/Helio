import { defineComponent, h } from "vue";
import { describe, expect, it, vi } from "vitest";
import { mountSuspended } from "@nuxt/test-utils/runtime";
import TurnstileWidget from "~/components/turnstile/TurnstileWidget.vue";

const turnstile = { reset: vi.fn(), options: {} as Record<string, () => void> };

const NuxtTurnstileStub = defineComponent({
  name: "NuxtTurnstile",
  props: { modelValue: String, options: Object },
  emits: ["update:modelValue"],
  setup(props, { emit, expose }) {
    turnstile.options = props.options as Record<string, () => void>;
    expose({ reset: turnstile.reset });
    return () => h("button", { onClick: () => emit("update:modelValue", "token-1") });
  },
});

async function mountWithToken() {
  const wrapper = await mountSuspended(TurnstileWidget, {
    global: { stubs: { NuxtTurnstile: NuxtTurnstileStub } },
  });
  await wrapper.find("button").trigger("click");
  return wrapper;
}

describe("TurnstileWidget", { timeout: 30_000 }, () => {
  it("clears the token and resets the challenge on reset", async () => {
    const wrapper = await mountWithToken();

    (wrapper.vm as unknown as { reset: () => void }).reset();

    expect(turnstile.reset).toHaveBeenCalled();
    expect(wrapper.emitted("update:modelValue")?.at(-1)).toEqual([""]);
  });

  it("clears the token when the challenge expires", async () => {
    const wrapper = await mountWithToken();

    turnstile.options["expired-callback"]!();

    expect(wrapper.emitted("update:modelValue")?.at(-1)).toEqual([""]);
  });

  it("clears the token when the challenge errors", async () => {
    const wrapper = await mountWithToken();

    turnstile.options["error-callback"]!();

    expect(wrapper.emitted("update:modelValue")?.at(-1)).toEqual([""]);
  });
});
