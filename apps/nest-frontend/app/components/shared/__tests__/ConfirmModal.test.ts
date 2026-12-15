import { beforeEach, describe, expect, it } from "vitest";
import { mountSuspended } from "@nuxt/test-utils/runtime";
import { flushPromises } from "@vue/test-utils";
import { h } from "vue";
import ConfirmModal from "~/components/shared/ConfirmModal.vue";

const baseProps = {
  open: true,
  title: "Remove it?",
  confirmLabel: "Remove",
  dismissLabel: "Keep it",
  color: "error" as const,
};

beforeEach(() => {
  document.body.innerHTML = "";
});

function findBodyButton(testId: string): HTMLButtonElement | null {
  return document.body.querySelector<HTMLButtonElement>(`[data-testid="${testId}"]`);
}

function pressEscape() {
  document.dispatchEvent(
    new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }),
  );
}

async function mountModal(props: {
  busy: boolean;
  description?: string;
  confirmDisabled?: boolean;
  initialFocus?: () => HTMLElement | null;
}) {
  const wrapper = await mountSuspended(ConfirmModal, {
    props: { ...baseProps, ...props },
    slots: { default: () => "Open", body: () => h("input", { id: "first-field" }) },
    attachTo: document.body,
  });
  await flushPromises();
  return wrapper;
}

describe("ConfirmModal", () => {
  it("renders the supplied description", async () => {
    await mountModal({ busy: false, description: "Supplied detail text" });

    expect(
      document.body.querySelector('[data-testid="confirm-description"]')?.textContent,
    ).toBe("Supplied detail text");
  });

  it("renders no description element without the prop", async () => {
    await mountModal({ busy: false });

    expect(document.body.querySelector('[data-testid="confirm-description"]')).toBeNull();
  });

  it("closes on escape while idle", async () => {
    const wrapper = await mountModal({ busy: false });

    pressEscape();
    await flushPromises();

    expect(wrapper.emitted("update:open")).toEqual([[false]]);
  });

  it("closes on dismiss while idle", async () => {
    const wrapper = await mountModal({ busy: false });

    findBodyButton("confirm-dismiss")!.click();
    await flushPromises();

    expect(wrapper.emitted("update:open")).toEqual([[false]]);
  });

  it("cannot be dismissed while busy", async () => {
    const wrapper = await mountModal({ busy: true });

    pressEscape();
    await flushPromises();

    expect(findBodyButton("confirm-dismiss")!.disabled).toBe(true);
    expect(wrapper.emitted("update:open")).toBeUndefined();
  });

  it("offers the header close button only while idle", async () => {
    await mountModal({ busy: false });
    expect(document.body.querySelector('[data-slot="header"] button')).not.toBeNull();

    document.body.innerHTML = "";
    await mountModal({ busy: true });
    expect(document.body.querySelector('[data-slot="header"] button')).toBeNull();
  });

  it("emits confirm when the confirm button is clicked", async () => {
    const wrapper = await mountModal({ busy: false });

    findBodyButton("confirm-submit")!.click();
    await flushPromises();

    expect(wrapper.emitted("confirm")).toHaveLength(1);
  });

  it("does not confirm while the confirm button is disabled", async () => {
    const wrapper = await mountModal({ busy: false, confirmDisabled: true });

    findBodyButton("confirm-submit")!.click();
    await flushPromises();

    expect(wrapper.emitted("confirm")).toBeUndefined();
  });

  it("focuses the field the caller names when it opens", async () => {
    await mountModal({
      busy: false,
      initialFocus: () => document.body.querySelector<HTMLInputElement>("#first-field"),
    });

    expect(document.activeElement?.id).toBe("first-field");
  });
});
