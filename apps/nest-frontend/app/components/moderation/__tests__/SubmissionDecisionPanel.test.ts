import { beforeEach, describe, expect, it, vi } from "vitest";
import { mockNuxtImport, mountSuspended } from "@nuxt/test-utils/runtime";
import { flushPromises } from "@vue/test-utils";
import { createSSRApp, h } from "vue";
import { renderToString } from "vue/server-renderer";
import SubmissionDecisionPanel from "~/components/moderation/SubmissionDecisionPanel.vue";
import { apiResult, makeApiClientMock, type ApiClientMock } from "~~/tests/helpers/mockApi";
import { makeSubmissionDetail } from "~~/tests/helpers/submissions";

const { apiState } = vi.hoisted(() => ({
  apiState: { current: null as ApiClientMock | null },
}));

mockNuxtImport("useApi", () => () => apiState.current!.client);

function listToasts() {
  return useToast().toasts.value.map((toast) => ({
    color: toast.color,
    description: toast.description,
  }));
}

const decidable = makeSubmissionDetail({ id: "sub-9", status: "in_review", canDecide: true });

function findBodyButton(testId: string): HTMLButtonElement | null {
  return document.body.querySelector<HTMLButtonElement>(`[data-testid="${testId}"]`);
}

async function typeNote(text: string) {
  const textarea = document.body.querySelector("textarea")!;
  textarea.value = text;
  textarea.dispatchEvent(new Event("input"));
  await flushPromises();
}

async function openDialog(testId: string, submission = decidable) {
  const wrapper = await mountSuspended(SubmissionDecisionPanel, {
    props: { submission },
    attachTo: document.body,
  });
  await wrapper.get(`[data-testid="${testId}"]`).trigger("click");
  await flushPromises();
  return wrapper;
}

async function renderOnServer(submission = decidable) {
  const app = createSSRApp({ render: () => h(SubmissionDecisionPanel, { submission }) });
  Object.assign(app._context, useNuxtApp().vueApp._context, { app });
  const html = await renderToString(app);
  return new DOMParser().parseFromString(html, "text/html");
}

beforeEach(() => {
  apiState.current = makeApiClientMock();
  useToast().clear();
  document.body.innerHTML = "";
});

describe("SubmissionDecisionPanel", () => {
  it("renders nothing when the viewer cannot decide", async () => {
    const wrapper = await mountSuspended(SubmissionDecisionPanel, {
      props: { submission: makeSubmissionDetail({ canDecide: false }) },
    });

    expect(wrapper.find('[data-testid="approve-submission"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="reject-submission"]').exists()).toBe(false);
  });

  it("renders the triggers disabled until the page hydrates", async () => {
    const serverDocument = await renderOnServer();
    const triggers = ["approve-submission", "reject-submission"].map(
      (testId) => serverDocument.querySelector<HTMLButtonElement>(`[data-testid="${testId}"]`)!,
    );

    expect(triggers.map((trigger) => trigger.disabled)).toEqual([true, true]);
  });

  it("enables the triggers once mounted", async () => {
    const wrapper = await mountSuspended(SubmissionDecisionPanel, { props: { submission: decidable } });

    expect(wrapper.get('[data-testid="approve-submission"]').attributes("disabled")).toBeUndefined();
    expect(wrapper.get('[data-testid="reject-submission"]').attributes("disabled")).toBeUndefined();
  });

  it.each(["approve-submission", "reject-submission"])(
    "opens %s with the note field focused",
    async (testId) => {
      await openDialog(testId);

      expect(document.activeElement).toBe(document.body.querySelector("textarea"));
    },
  );

  it("names the author in the dialog description", async () => {
    await openDialog("reject-submission");

    expect(document.body.querySelector('[data-testid="confirm-description"]')?.textContent).toContain("Ada Lovelace");
  });

  it("explains why reject is disabled until a note is written", async () => {
    const helper = '[data-testid="reject-note-field"] [id$="-help"]';
    await openDialog("reject-submission");

    expect(document.body.querySelector(helper)).not.toBeNull();
    await typeNote("Missing a license file");
    expect(document.body.querySelector(helper)).toBeNull();
  });

  it("approves with a null body when the note is left empty", async () => {
    apiState.current!.POST.mockResolvedValue(apiResult.ok(decidable));
    const wrapper = await openDialog("approve-submission");

    findBodyButton("confirm-submit")!.click();
    await flushPromises();

    expect(apiState.current!.POST).toHaveBeenCalledWith("/api/v1/submissions/{id}/approve", {
      params: { path: { id: "sub-9" } },
      body: null,
    });
    expect(wrapper.emitted("decided")).toHaveLength(1);
  });

  it("approves with a null body when the note is only whitespace", async () => {
    apiState.current!.POST.mockResolvedValue(apiResult.ok(decidable));
    await openDialog("approve-submission");

    await typeNote("   ");
    findBodyButton("confirm-submit")!.click();
    await flushPromises();

    expect(apiState.current!.POST.mock.calls[0]![1].body).toBeNull();
  });

  it("closes the dialog and reports success after a decision", async () => {
    apiState.current!.POST.mockResolvedValue(apiResult.ok(decidable));
    await openDialog("approve-submission");

    findBodyButton("confirm-submit")!.click();
    await flushPromises();

    expect(findBodyButton("confirm-submit")).toBeNull();
    expect(listToasts().map((toast) => toast.color)).toEqual(["success"]);
  });

  it("sends the trimmed approve note when one is given", async () => {
    apiState.current!.POST.mockResolvedValue(apiResult.ok(decidable));
    await openDialog("approve-submission");

    await typeNote("  Looks good  ");
    findBodyButton("confirm-submit")!.click();
    await flushPromises();

    expect(apiState.current!.POST.mock.calls[0]![1].body).toEqual({ note: "Looks good" });
  });

  it("blocks a reject until the note has text", async () => {
    await openDialog("reject-submission");

    await typeNote("   ");
    const confirm = findBodyButton("confirm-submit")!;
    confirm.click();
    await flushPromises();

    expect(confirm.disabled).toBe(true);
    expect(apiState.current!.POST).not.toHaveBeenCalled();
  });

  it("rejects with the note the moderator wrote", async () => {
    apiState.current!.POST.mockResolvedValue(apiResult.ok(decidable));
    const wrapper = await openDialog("reject-submission");

    await typeNote("Missing a license file");
    findBodyButton("confirm-submit")!.click();
    await flushPromises();

    expect(apiState.current!.POST).toHaveBeenCalledWith("/api/v1/submissions/{id}/reject", {
      params: { path: { id: "sub-9" } },
      body: { note: "Missing a license file" },
    });
    expect(wrapper.emitted("decided")).toHaveLength(1);
  });

  it("shows the backend message and refreshes when another decision won", async () => {
    apiState.current!.POST.mockResolvedValue(apiResult.err(409, "Submission is already decided"));
    const wrapper = await openDialog("approve-submission");

    findBodyButton("confirm-submit")!.click();
    await flushPromises();

    expect(listToasts()).toEqual([
      { color: "error", description: expect.stringContaining("Submission is already decided") },
    ]);
    expect(wrapper.emitted("decided")).toHaveLength(1);
  });

  it("keeps the dialog without refreshing on other failures", async () => {
    apiState.current!.POST.mockResolvedValue(apiResult.err(500, "Database unavailable"));
    const wrapper = await openDialog("approve-submission");

    findBodyButton("confirm-submit")!.click();
    await flushPromises();

    expect(listToasts()).toEqual([
      { color: "error", description: expect.stringContaining("Database") },
    ]);
    expect(wrapper.emitted("decided")).toBeUndefined();
    expect(findBodyButton("confirm-submit")).not.toBeNull();
  });
});
