import { computed } from "vue";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { mockComponent, mockNuxtImport, mountSuspended } from "@nuxt/test-utils/runtime";
import { flushPromises, type VueWrapper } from "@vue/test-utils";
import SubmitPage from "~/pages/submit.vue";
import type { SubmissionMetadata } from "~/features/submissions/types";
import {
  clearStashedHandoff,
  readStashedHandoff,
  stashHandoff,
} from "~/features/submissions/netlogo";
import { apiResult, makeApiClientMock, type ApiClientMock } from "~~/tests/helpers/mockApi";
import { makeSubmissionDetail } from "~~/tests/helpers/submissions";

const { apiState, userState, turnstile } = vi.hoisted(() => ({
  apiState: { current: null as ApiClientMock | null },
  userState: {
    current: { isLoggedIn: true } as { isLoggedIn: boolean; user?: { id: string } },
  },
  turnstile: { reset: vi.fn() },
}));

mockNuxtImport("useApi", () => () => apiState.current!.client);
mockNuxtImport("useUser", () => () => computed(() => userState.current));

mockComponent("TurnstileWidget", async () => {
  const { defineComponent, h } = await import("vue");
  return defineComponent({
    emits: ["update:modelValue"],
    setup(_, { emit, expose }) {
      expose({
        reset: () => {
          turnstile.reset();
          emit("update:modelValue", "");
        },
      });
      return () =>
        h("button", {
          type: "button",
          "data-testid": "turnstile",
          onClick: () => emit("update:modelValue", "token-1"),
        });
    },
  });
});

const metadata: SubmissionMetadata = {
  name: "gis-tools",
  version: "1.2.0",
  displayName: "GIS Tools",
  shortDescription: "Read shapefiles",
  longDescription: "Reads shapefiles into patches.",
  contributors: ["Ada Lovelace"],
  license: "MIT",
};
const returnUrl = "http://127.0.0.1:9000/done";

function encodeFragment(payload: Partial<SubmissionMetadata>, back: string) {
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `#metadata=${encoded}&return=${encodeURIComponent(back)}`;
}

function refuse(statusCode: number, message: string) {
  apiState.current!.POST.mockResolvedValue({
    error: { statusCode, message, error: "", correlationId: "" },
    response: new Response(null, { status: statusCode }),
  });
}

async function chooseFile(wrapper: VueWrapper) {
  const input = wrapper.find('input[type="file"]');
  const file = new File([new Uint8Array(10)], "bundle.zip", { type: "application/zip" });
  Object.defineProperty(input.element, "files", { value: [file], configurable: true });
  await input.trigger("change");
}

async function mountPage(route = "/submit") {
  const wrapper = await mountSuspended(SubmitPage, { route });
  await vi.waitFor(() => expect(wrapper.find("form").exists()).toBe(true));
  return wrapper;
}

async function submit(wrapper: VueWrapper) {
  await chooseFile(wrapper);
  await wrapper.find('[data-testid="turnstile"]').trigger("click");
  await wrapper.find("form").trigger("submit");
  await vi.waitFor(() => expect(apiState.current!.POST).toHaveBeenCalled());
  await vi.waitFor(() => expect(turnstile.reset).toHaveBeenCalled());
}

beforeEach(async () => {
  vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:bundle");
  apiState.current = makeApiClientMock();
  apiState.current.GET.mockResolvedValue(apiResult.ok({ name: "available", version: "free" }));
  apiState.current.POST.mockResolvedValue(apiResult.ok({ id: "s-1" }));
  userState.current = { isLoggedIn: true };
  turnstile.reset.mockClear();
  clearStashedHandoff();
  await useRouter().push("/packages");
});

describe("submit page handoff", { timeout: 30_000 }, () => {
  it("stashes the NetLogo fragment and strips it from the URL", async () => {
    const router = useRouter();

    await router.push(`/submit${encodeFragment(metadata, returnUrl)}`);

    expect(router.currentRoute.value.path).toBe("/submit");
    expect(router.currentRoute.value.hash).toBe("");
    expect(readStashedHandoff()).toEqual({ metadata, returnUrl });
  });

  it("keeps a good stash when a later fragment carries nothing usable", async () => {
    stashHandoff({ metadata, returnUrl });
    const router = useRouter();

    await router.push("/submit#metadata=%25%25%25not-base64");

    expect(router.currentRoute.value.hash).toBe("");
    expect(readStashedHandoff()).toEqual({ metadata, returnUrl });
  });

  it("sends a signed out user to log in with next=/submit and keeps the stash", async () => {
    userState.current = { isLoggedIn: false };
    const router = useRouter();

    await router.push(`/submit${encodeFragment(metadata, returnUrl)}`);

    expect(router.currentRoute.value.path).toBe("/login");
    expect(router.currentRoute.value.query.next).toBe("/submit");
    expect(readStashedHandoff()).toEqual({ metadata, returnUrl });
  });

  it("fills the form from the stash", async () => {
    stashHandoff({ metadata, returnUrl });

    const wrapper = await mountPage();

    const values = wrapper.findAll("input").map((input) => input.element.value);
    expect(values).toEqual(expect.arrayContaining([metadata.name, metadata.displayName]));
  });

  it("prefills a new version from the owner's latest release without reusing its version or bundle", async () => {
    userState.current = { isLoggedIn: true, user: { id: "user-1" } };
    const latest = { ...metadata, license: "Apache-2.0", homepage: "https://example.com/gis" };
    apiState.current!.GET.mockResolvedValueOnce(apiResult.ok({ author: { id: "user-1" }, latest }));

    const wrapper = await mountPage("/submit?name=gis-tools");

    const values = wrapper.findAll("input").map((input) => input.element.value);
    expect(values).toEqual(
      expect.arrayContaining([latest.name, latest.displayName, latest.shortDescription, latest.homepage]),
    );
    expect(wrapper.get("textarea").element.value).toBe(latest.longDescription);
    expect(wrapper.get('[data-field="license"]').text()).toContain("Apache License 2.0");
    expect(wrapper.get<HTMLInputElement>('[data-field="version"] input').element.value).toBe("");
    expect(wrapper.get<HTMLInputElement>('input[type="file"]').element.value).toBe("");
  });

  it("keeps only the name when the package belongs to another author", async () => {
    userState.current = { isLoggedIn: true, user: { id: "user-2" } };
    apiState.current!.GET.mockResolvedValueOnce(apiResult.ok({ author: { id: "user-1" }, latest: metadata }));

    const wrapper = await mountPage("/submit?name=gis-tools");

    const values = wrapper.findAll("input").map((input) => input.element.value);
    expect(values).toContain(metadata.name);
    expect(values).not.toContain(metadata.displayName);
  });

  it("keeps the package name when the latest release cannot be loaded", async () => {
    userState.current = { isLoggedIn: true, user: { id: "user-1" } };
    apiState.current!.GET.mockResolvedValueOnce(apiResult.err(404));
    const wrapper = await mountPage("/submit?name=gis-tools");

    const values = wrapper.findAll("input").map((input) => input.element.value);
    expect(values).toContain("gis-tools");
    expect(wrapper.get('[data-field="license"]').text()).not.toContain("MIT");
  });
});

describe("submit page resubmit prefill", { timeout: 30_000 }, () => {
  function serveSubmission(authorId: string) {
    const submission = makeSubmissionDetail({
      id: "sub-9",
      status: "rejected",
      author: { id: authorId, name: "Ada Lovelace" },
      homepage: "https://example.com/gis",
    });
    apiState.current!.GET.mockImplementation((path: string) =>
      Promise.resolve(
        path === "/api/v1/submissions/{id}"
          ? apiResult.ok(submission)
          : apiResult.ok({ name: "available", version: "free" }),
      ),
    );
    return submission;
  }

  it("fills the form from the viewer's own submission and leaves the bundle empty", async () => {
    userState.current = { isLoggedIn: true, user: { id: "user-1" } };
    const submission = serveSubmission("user-1");

    const wrapper = await mountPage("/submit?from=sub-9");

    const values = wrapper.findAll("input").map((input) => input.element.value);
    expect(values).toEqual(
      expect.arrayContaining([submission.name, submission.version, submission.displayName, "https://example.com/gis"]),
    );
    expect(wrapper.text()).not.toContain("bundle.zip");
  });

  it("ignores a submission that belongs to someone else", async () => {
    userState.current = { isLoggedIn: true, user: { id: "user-2" } };
    const submission = serveSubmission("user-1");

    const wrapper = await mountPage("/submit?from=sub-9");

    const values = wrapper.findAll("input").map((input) => input.element.value);
    expect(values).not.toContain(submission.displayName);
  });
});

describe("submit page prefill precedence", { timeout: 30_000 }, () => {
  const own = makeSubmissionDetail({
    id: "sub-9",
    status: "rejected",
    name: "own-package",
    displayName: "Own Package",
    author: { id: "user-1", name: "Ada Lovelace" },
  });

  function serveSubmission(result: "ok" | "fail") {
    apiState.current!.GET.mockImplementation(async (path: string) => {
      if (path === "/api/v1/submissions/{id}") {
        return result === "ok" ? apiResult.ok(own) : apiResult.err(500, "Boom");
      }
      if (path === "/api/v1/packages/{name}") return apiResult.err(404);
      return apiResult.ok({ name: "available", version: "free" });
    });
  }

  function inputValues(wrapper: VueWrapper) {
    return wrapper.findAll("input").map((input) => input.element.value);
  }

  beforeEach(() => {
    userState.current = { isLoggedIn: true, user: { id: "user-1" } };
  });

  it("prefers the resubmitted submission over ?name= and the stash", async () => {
    stashHandoff({ metadata, returnUrl: null });
    serveSubmission("ok");

    const wrapper = await mountPage("/submit?from=sub-9&name=other-package");

    const values = inputValues(wrapper);
    expect(values).toContain("own-package");
    expect(values).not.toContain("other-package");
    expect(values).not.toContain(metadata.name);
  });

  it("falls back to ?name= only when the submission cannot be loaded", async () => {
    stashHandoff({ metadata, returnUrl: null });
    serveSubmission("fail");

    const wrapper = await mountPage("/submit?from=sub-9&name=other-package");

    const values = inputValues(wrapper);
    expect(values).toContain("other-package");
    expect(values).not.toContain(metadata.displayName);
    expect(values).not.toContain("own-package");
  });
});

describe("submit page stale handoff", { timeout: 30_000 }, () => {
  function inputValues(wrapper: VueWrapper) {
    return wrapper.findAll("input").map((input) => input.element.value);
  }

  it("ignores and clears the stash on a named visit", async () => {
    stashHandoff({ metadata, returnUrl });

    const wrapper = await mountPage("/submit?name=other-package");
    const values = inputValues(wrapper);
    expect(values).toContain("other-package");
    expect(values).not.toContain(metadata.displayName);
    expect(readStashedHandoff()).toBeNull();
  });

  it("ignores and clears the stash on a resubmit visit", async () => {
    userState.current = { isLoggedIn: true, user: { id: "user-1" } };
    stashHandoff({ metadata, returnUrl });
    const own = makeSubmissionDetail({
      id: "sub-9",
      status: "rejected",
      name: "own-package",
      displayName: "Own Package",
      author: { id: "user-1", name: "Ada Lovelace" },
    });
    apiState.current!.GET.mockImplementation((path: string) =>
      Promise.resolve(
        path === "/api/v1/submissions/{id}"
          ? apiResult.ok(own)
          : apiResult.ok({ name: "available", version: "free" }),
      ),
    );

    const wrapper = await mountPage("/submit?from=sub-9");

    const values = inputValues(wrapper);
    expect(values).toContain("own-package");
    expect(values).not.toContain(metadata.displayName);
    expect(readStashedHandoff()).toBeNull();
  });

  it("keeps the stash on a bare visit until a create succeeds", async () => {
    stashHandoff({ metadata, returnUrl });

    const wrapper = await mountPage();

    expect(inputValues(wrapper)).toContain(metadata.displayName);
    expect(readStashedHandoff()).toEqual({ metadata, returnUrl });

    await submit(wrapper);
    await vi.waitFor(() => expect(useRouter().currentRoute.value.query.return).toBe(returnUrl));
    expect(readStashedHandoff()).toBeNull();
  });
});

describe("submit page double submit", { timeout: 30_000 }, () => {
  it("sends one request when submit is triggered again while the first is pending", async () => {
    stashHandoff({ metadata, returnUrl: null });
    apiState.current!.POST.mockReturnValue(new Promise(() => {}));
    const wrapper = await mountPage();
    await chooseFile(wrapper);
    await wrapper.find('[data-testid="turnstile"]').trigger("click");

    await wrapper.find("form").trigger("submit");
    await vi.waitFor(() => expect(apiState.current!.POST).toHaveBeenCalledOnce());
    await wrapper.find("form").trigger("submit");
    await flushPromises();

    expect(apiState.current!.POST).toHaveBeenCalledOnce();
  });
});

describe("submit page responses", { timeout: 30_000 }, () => {
  it("navigates to the submission with the return URL and clears the stash", async () => {
    stashHandoff({ metadata, returnUrl });
    const push = vi.spyOn(useRouter(), "push").mockResolvedValue(undefined);
    const wrapper = await mountPage();

    await submit(wrapper);

    await vi.waitFor(() =>
      expect(push).toHaveBeenCalledWith({
        path: "/submissions/s-1",
        query: { return: returnUrl },
        state: { submissionReceived: true },
      }),
    );
    expect(readStashedHandoff()).toBeNull();
    push.mockRestore();
  });

  it("navigates without a return URL when the stash has none", async () => {
    stashHandoff({ metadata, returnUrl: null });
    const push = vi.spyOn(useRouter(), "push").mockResolvedValue(undefined);
    const wrapper = await mountPage();

    await submit(wrapper);

    await vi.waitFor(() =>
      expect(push).toHaveBeenCalledWith({
        path: "/submissions/s-1",
        query: {},
        state: { submissionReceived: true },
      }),
    );
    push.mockRestore();
  });

  it.each([
    [403, "Turnstile check failed"],
    [503, "Turnstile verification unavailable"],
  ])("resets the widget and keeps the file and stash on %i", async (status, message) => {
    stashHandoff({ metadata, returnUrl });
    refuse(status, message);
    const wrapper = await mountPage();

    await submit(wrapper);

    await vi.waitFor(() => expect(wrapper.find('[data-testid="submit-failure"]').exists()).toBe(true));
    expect(turnstile.reset).toHaveBeenCalledOnce();
    expect(wrapper.find('button[type="submit"]').attributes("disabled")).toBeUndefined();
    expect(wrapper.text()).toContain("bundle.zip");
    expect(readStashedHandoff()).toEqual({ metadata, returnUrl });
    expect(wrapper.find(`a[href="${returnUrl}"]`).exists()).toBe(true);
  });

  it("hides the browser text of a request that never reached the backend", async () => {
    stashHandoff({ metadata, returnUrl: null });
    apiState.current!.POST.mockRejectedValue(new TypeError("Failed to fetch"));
    const wrapper = await mountPage();

    await submit(wrapper);

    await vi.waitFor(() => expect(wrapper.find('[data-testid="submit-failure"]').exists()).toBe(true));
    expect(wrapper.text()).not.toContain("Failed to fetch");
    expect(wrapper.text()).toContain("bundle.zip");
  });

  it.each([
    [409, "Version 1.2.0 of gis-tools already exists"],
    [413, "File exceeds the maximum allowed size"],
  ])("shows the backend message on %i", async (status, message) => {
    stashHandoff({ metadata, returnUrl: null });
    refuse(status, message);
    const wrapper = await mountPage();

    await submit(wrapper);

    await vi.waitFor(() =>
      expect(wrapper.get('[data-testid="submit-failure"]').text()).toContain(message),
    );
    expect(wrapper.text()).toContain("bundle.zip");
  });
});
