import { describe, expect, it, vi } from "vitest";
import { mountSuspended } from "@nuxt/test-utils/runtime";
import { nextTick } from "vue";
import AsyncBoundary from "~/components/shared/AsyncBoundary.vue";

const slots = {
  loading: () => "loading",
  error: ({ error }: { error: unknown }) => `error:${error instanceof Error ? error.message : "other"}`,
  empty: () => "empty",
  default: () => "content",
};

describe("AsyncBoundary", () => {
  it("holds the loading slot back until the delay elapses", async () => {
    vi.useFakeTimers();
    try {
      const wrapper = await mountSuspended(AsyncBoundary, {
        props: { pending: true, empty: true, loadingDelay: 200 },
        slots,
      });
      expect(wrapper.text()).toBe("");

      vi.advanceTimersByTime(200);
      await nextTick();
      expect(wrapper.text()).toBe("loading");
    } finally {
      vi.useRealTimers();
    }
  });

  it("never paints the loading slot for a fetch that settles within the delay", async () => {
    vi.useFakeTimers();
    try {
      const wrapper = await mountSuspended(AsyncBoundary, {
        props: { pending: true, empty: true, loadingDelay: 200 },
        slots,
      });
      vi.advanceTimersByTime(50);
      await wrapper.setProps({ pending: false, empty: false });
      vi.advanceTimersByTime(200);
      await nextTick();
      expect(wrapper.text()).toBe("content");
    } finally {
      vi.useRealTimers();
    }
  });

  it("renders the empty slot when idle without rows", async () => {
    const wrapper = await mountSuspended(AsyncBoundary, {
      props: { pending: false, empty: true },
      slots,
    });
    expect(wrapper.text()).toBe("empty");
  });

  it("hands the failure to the error slot", async () => {
    const wrapper = await mountSuspended(AsyncBoundary, {
      props: { pending: false, error: new Error("boom") },
      slots,
    });

    expect(wrapper.text()).toBe("error:boom");
  });

  it("shows the error instead of the empty state", async () => {
    const wrapper = await mountSuspended(AsyncBoundary, {
      props: { pending: false, empty: true, error: new Error("boom") },
      slots,
    });

    expect(wrapper.text()).toBe("error:boom");
  });

  it("falls back to its own error view without an error slot, for a non-Error value", async () => {
    const wrapper = await mountSuspended(AsyncBoundary, {
      props: { pending: false, error: "string failure" },
      slots: { default: slots.default },
    });

    expect(wrapper.text()).not.toBe("content");
    expect(wrapper.text()).not.toContain("string failure");
  });

  it("shows the content when it neither fails nor is empty", async () => {
    const wrapper = await mountSuspended(AsyncBoundary, {
      props: { pending: false, empty: false },
      slots,
    });

    expect(wrapper.text()).toBe("content");
  });
});
