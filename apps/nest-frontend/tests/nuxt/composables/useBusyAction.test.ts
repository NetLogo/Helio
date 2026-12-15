import { beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises } from "@vue/test-utils";
import { useBusyAction } from "~/composables/action/useBusyAction";

function listToasts() {
  return useToast().toasts.value.map((toast) => ({ color: toast.color, description: toast.description }));
}

beforeEach(() => {
  useToast().clear();
});

describe("useBusyAction", () => {
  it("is busy only while the action runs", async () => {
    const { busy, run } = useBusyAction();
    let finish!: () => void;
    const pending = run(() => new Promise<void>((resolve) => (finish = resolve)), {
      done: "Saved",
      failed: "Save",
    });

    expect(busy.value).toBe(true);
    finish();
    await pending;
    expect(busy.value).toBe(false);
  });

  it("reports success and runs the completion callback", async () => {
    const onDone = vi.fn();
    const onFailed = vi.fn();
    const { run } = useBusyAction();

    await run(() => Promise.resolve(), { done: "Saved", failed: "Save", onDone, onFailed });
    await flushPromises();

    expect(onDone).toHaveBeenCalledOnce();
    expect(onFailed).not.toHaveBeenCalled();
    expect(listToasts()).toEqual([{ color: "success", description: undefined }]);
  });

  it("reports a failure with the error message and hands the error over", async () => {
    const error = new Error("Already in review");
    const onDone = vi.fn();
    const onFailed = vi.fn();
    const { busy, run } = useBusyAction();

    await run(() => Promise.reject(error), { done: "Saved", failed: "save", onDone, onFailed });
    await flushPromises();

    expect(busy.value).toBe(false);
    expect(onDone).not.toHaveBeenCalled();
    expect(onFailed).toHaveBeenCalledWith(error);
    expect(listToasts()).toEqual([{ color: "error", description: "Already in review" }]);
  });

  it("hands a non-Error rejection over without a description", async () => {
    const onFailed = vi.fn();
    const { busy, run } = useBusyAction();

    await run(() => Promise.reject("boom"), { done: "Saved", failed: "save", onFailed });

    expect(onFailed).toHaveBeenCalledWith("boom");
    expect(listToasts()).toEqual([{ color: "error", description: undefined }]);
    expect(busy.value).toBe(false);
  });

  it("runs a second action after the first one failed", async () => {
    const { busy, run } = useBusyAction();

    await run(() => Promise.reject(new Error("first")), { done: "Saved", failed: "save" });
    await run(() => Promise.resolve(), { done: "Saved", failed: "save" });

    expect(listToasts().map((toast) => toast.color)).toEqual(["error", "success"]);
    expect(busy.value).toBe(false);
  });


  it("ignores a second call while the first is in flight", async () => {
    const send = vi.fn();
    let finish!: () => void;
    send.mockImplementation(() => new Promise<void>((resolve) => (finish = resolve)));
    const { busy, run } = useBusyAction();

    const first = run(send, { done: "Saved", failed: "save" });
    await run(send, { done: "Saved", failed: "save" });

    expect(send).toHaveBeenCalledOnce();
    expect(busy.value).toBe(true);
    finish();
    await first;
    expect(busy.value).toBe(false);
    expect(listToasts()).toEqual([{ color: "success", description: undefined }]);
  });

  it("does not report a failing completion callback as a failed send", async () => {
    const onFailed = vi.fn();
    const { busy, run } = useBusyAction();

    await expect(
      run(() => Promise.resolve(), {
        done: "Saved",
        failed: "save",
        onDone: () => {
          throw new Error("follow-up");
        },
        onFailed,
      }),
    ).rejects.toThrow("follow-up");

    expect(onFailed).not.toHaveBeenCalled();
    expect(listToasts()).toEqual([{ color: "success", description: undefined }]);
    expect(busy.value).toBe(false);
  });
});
