import { beforeEach, describe, expect, it, vi } from "vitest";
import { mockNuxtImport, mountSuspended } from "@nuxt/test-utils/runtime";
import { flushPromises } from "@vue/test-utils";
import UnpublishVersionButton from "~/components/moderation/UnpublishVersionButton.vue";
import { apiResult, makeApiClientMock, type ApiClientMock } from "~~/tests/helpers/mockApi";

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

const NAVIGATION_TIMEOUT_MS = 10_000;

function currentPath() {
  return useRouter().currentRoute.value.path;
}

function waitForPath(expected: string) {
  return vi.waitFor(() => expect(currentPath()).toBe(expected), { timeout: NAVIGATION_TIMEOUT_MS });
}

const props = { name: "flocking-tools", version: "1.0.0", author: "Ada Lovelace" };
const path = { name: props.name, version: props.version };

function notFound() {
  return apiResult.err(404, "Package flocking-tools not found");
}

function findBodyButton(testId: string): HTMLButtonElement | null {
  return document.body.querySelector<HTMLButtonElement>(`[data-testid="${testId}"]`);
}

async function openModal(author: string | null = props.author) {
  const wrapper = await mountSuspended(UnpublishVersionButton, {
    props: { ...props, author },
    attachTo: document.body,
  });
  await wrapper.get('[data-testid="unpublish-version"]').trigger("click");
  await flushPromises();
  return wrapper;
}

async function typeConfirmName(value: string) {
  const input = document.body.querySelector<HTMLInputElement>(
    '[data-testid="unpublish-confirm-name"]',
  )!;
  input.value = value;
  input.dispatchEvent(new Event("input"));
  await flushPromises();
}

async function confirmUnpublish() {
  const wrapper = await openModal();
  await typeConfirmName(props.name);
  findBodyButton("confirm-submit")!.click();
  await flushPromises();
  return wrapper;
}

beforeEach(async () => {
  apiState.current = makeApiClientMock();
  useToast().clear();
  document.body.innerHTML = "";
  await useRouter().push("/moderation-origin").catch(() => undefined);
});

describe("UnpublishVersionButton", () => {
  it("opens with the empty confirm name field focused", async () => {
    await openModal();
    const input = document.body.querySelector<HTMLInputElement>(
      '[data-testid="unpublish-confirm-name"]',
    )!;

    expect(document.activeElement).toBe(input);
    expect(input.placeholder).toBe("");
  });

  it("explains why unpublish is disabled until the name matches", async () => {
    const helper = '[data-testid="unpublish-confirm-field"] [id$="-help"]';
    await openModal();

    expect(document.body.querySelector(helper)).not.toBeNull();
    await typeConfirmName(props.name);
    expect(document.body.querySelector(helper)).toBeNull();
  });

  it("keeps the confirm button disabled until the package name is typed", async () => {
    await openModal();

    expect(findBodyButton("confirm-submit")!.disabled).toBe(true);
    await typeConfirmName("flocking");
    expect(findBodyButton("confirm-submit")!.disabled).toBe(true);
    await typeConfirmName(props.name);
    expect(findBodyButton("confirm-submit")!.disabled).toBe(false);
  });

  it("does nothing until the moderator confirms", async () => {
    await openModal();

    expect(apiState.current!.POST).not.toHaveBeenCalled();
  });

  it("unpublishes the exact version and returns to the package page", async () => {
    apiState.current!.POST.mockResolvedValue(apiResult.noContent());
    apiState.current!.GET.mockResolvedValue(apiResult.ok({ name: props.name }));

    await confirmUnpublish();

    expect(apiState.current!.POST).toHaveBeenCalledWith(
      "/api/v1/packages/{name}/versions/{version}/unpublish",
      { params: { path } },
    );
    await waitForPath("/packages/flocking-tools");
    expect(listToasts().map((toast) => toast.color)).toEqual(["success"]);
  });

  it("still returns to the package page when the lookup after unpublishing fails", async () => {
    apiState.current!.POST.mockResolvedValue(apiResult.noContent());
    apiState.current!.GET.mockResolvedValue(apiResult.err(500, "Boom"));

    await confirmUnpublish();

    await waitForPath("/packages/flocking-tools");
  });

  it("returns to the package list when the package has no version left", async () => {
    apiState.current!.POST.mockResolvedValue(apiResult.noContent());
    apiState.current!.GET.mockResolvedValue(notFound());

    await confirmUnpublish();

    await waitForPath("/packages");
  });

  it("shows the backend message when the server refuses", async () => {
    apiState.current!.POST.mockResolvedValue(apiResult.err(409, "Version is already unpublished"));

    await confirmUnpublish();

    expect(listToasts()).toEqual([
      { color: "error", description: expect.stringContaining("Version is already unpublished") },
    ]);
    expect(currentPath()).not.toMatch(/^\/packages/);
    expect(findBodyButton("confirm-submit")).not.toBeNull();
  });

  it.each(["Flocking-Tools", " flocking-tools", "flocking-tools "])(
    "keeps the confirm button disabled for the near miss %j",
    async (typed) => {
      await openModal();

      await typeConfirmName(typed);

      expect(findBodyButton("confirm-submit")!.disabled).toBe(true);
    },
  );

  it("forgets the typed name when the dialog is dismissed", async () => {
    const wrapper = await openModal();
    await typeConfirmName(props.name);
    findBodyButton("confirm-dismiss")!.click();
    await flushPromises();

    await wrapper.get('[data-testid="unpublish-version"]').trigger("click");
    await flushPromises();

    expect(findBodyButton("confirm-submit")!.disabled).toBe(true);
  });

  it("opens without an author name", async () => {
    await openModal(null);

    expect(findBodyButton("confirm-submit")).not.toBeNull();
    const description = document.body.querySelector('[data-testid="confirm-description"]');
    expect(description).not.toBeNull();
    expect(description!.textContent).not.toContain("null");
  });
});
