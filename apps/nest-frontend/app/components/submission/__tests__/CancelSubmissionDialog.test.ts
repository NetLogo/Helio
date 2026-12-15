import { beforeEach, describe, expect, it, vi } from "vitest";
import { mockNuxtImport, mountSuspended } from "@nuxt/test-utils/runtime";
import { flushPromises } from "@vue/test-utils";
import CancelSubmissionDialog from "~/components/submission/CancelSubmissionDialog.vue";
import { apiResult, makeApiClientMock, type ApiClientMock } from "~~/tests/helpers/mockApi";
import { makeSubmissionDetail } from "~~/tests/helpers/submissions";

const { apiState } = vi.hoisted(() => ({
  apiState: { current: null as ApiClientMock | null },
}));

mockNuxtImport("useApi", () => () => apiState.current!.client);

beforeEach(() => {
  apiState.current = makeApiClientMock();
  document.body.innerHTML = "";
});

function findBodyButton(testId: string): HTMLButtonElement | null {
  return document.body.querySelector<HTMLButtonElement>(`[data-testid="${testId}"]`);
}

describe("CancelSubmissionDialog", () => {
  it("renders nothing when the submission cannot be canceled", async () => {
    const wrapper = await mountSuspended(CancelSubmissionDialog, {
      props: { submission: { id: "sub-1", canCancel: false } },
    });

    expect(wrapper.find("button").exists()).toBe(false);
  });

  it("cancels after confirmation and reports it", async () => {
    apiState.current!.POST.mockResolvedValue(
      apiResult.ok(makeSubmissionDetail({ id: "sub-1", status: "canceled" })),
    );
    const wrapper = await mountSuspended(CancelSubmissionDialog, {
      props: { submission: { id: "sub-1", canCancel: true } },
      attachTo: document.body,
    });

    await wrapper.find("button").trigger("click");
    await flushPromises();
    expect(apiState.current!.POST).not.toHaveBeenCalled();

    findBodyButton("confirm-submit")!.click();
    await flushPromises();

    const [path, options] = apiState.current!.POST.mock.calls[0]!;
    expect(path).toBe("/api/v1/submissions/{id}/cancel");
    expect(options.params.path).toEqual({ id: "sub-1" });
    expect(wrapper.emitted("canceled")).toHaveLength(1);
  });

  it("does not report a cancel the server refused", async () => {
    apiState.current!.POST.mockResolvedValue(apiResult.err(409, "Already in review"));
    const wrapper = await mountSuspended(CancelSubmissionDialog, {
      props: { submission: { id: "sub-1", canCancel: true } },
      attachTo: document.body,
    });

    await wrapper.find("button").trigger("click");
    await flushPromises();
    findBodyButton("confirm-submit")!.click();
    await flushPromises();

    expect(apiState.current!.POST).toHaveBeenCalledOnce();
    expect(wrapper.emitted("canceled")).toBeUndefined();
  });
});
