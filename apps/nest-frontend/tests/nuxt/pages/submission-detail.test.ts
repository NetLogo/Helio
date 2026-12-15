import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mockNuxtImport, mountSuspended } from "@nuxt/test-utils/runtime";
import { flushPromises } from "@vue/test-utils";
import SubmissionPage from "~/pages/submissions/[id].vue";
import submissionUi from "~/features/submissions/submission-ui.json";
import { apiResult, makeApiClientMock, type ApiClientMock } from "~~/tests/helpers/mockApi";
import { makeSession, makeUser } from "~~/tests/helpers/mockUser";
import { makeSubmissionDetail } from "~~/tests/helpers/submissions";

const { apiState, userState } = vi.hoisted(() => ({
  apiState: { current: null as ApiClientMock | null },
  userState: { current: null as unknown },
}));

mockNuxtImport("useApi", () => () => apiState.current!.client);
mockNuxtImport("useUser", () => () => computed(() => userState.current));

const route = "/submissions/sub-1";
const mounted: Array<{ unmount: () => void }> = [];

async function mountPage(options: Parameters<typeof mountSuspended>[1]) {
  const wrapper = await mountSuspended(SubmissionPage, options);
  mounted.push(wrapper);
  return wrapper;
}

beforeEach(() => {
  clearNuxtData();
  document.body.innerHTML = "";
  apiState.current = makeApiClientMock();
  const user = makeUser();
  userState.current = { ...user, isLoggedIn: true, user, session: makeSession(user.id) };
});

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function shownStatus(wrapper: Awaited<ReturnType<typeof mountSuspended>>) {
  return wrapper.get('[data-testid="status-badge"]').attributes("data-status");
}

function respondWith(...statuses: Array<SubmissionStatus>) {
  for (const status of statuses) {
    apiState.current!.GET.mockResolvedValueOnce(apiResult.ok(makeSubmissionDetail({ status })));
  }
}

async function advancePolls(count: number) {
  for (let poll = 0; poll < count; poll += 1) {
    vi.advanceTimersByTime(submissionUi.pollIntervalMs);
    await flushPromises();
  }
}

describe("submission page polling", () => {
  it("refreshes while in flight and stops once in review", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    respondWith("pending", "processing", "in_review", "approved");
    const wrapper = await mountPage({ route });
    expect(shownStatus(wrapper)).toBe("pending");
    expect(apiState.current!.GET.mock.calls[0]![1].params.path).toEqual({ id: "sub-1" });

    await advancePolls(2);
    expect(shownStatus(wrapper)).toBe("in_review");
    expect(apiState.current!.GET).toHaveBeenCalledTimes(3);

    await advancePolls(3);
    expect(apiState.current!.GET).toHaveBeenCalledTimes(3);
    wrapper.unmount();
  });

  it("keeps the last data and keeps polling after a failed refresh", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    respondWith("pending");
    apiState.current!.GET.mockResolvedValueOnce({
      error: "<html>Bad Gateway</html>",
      response: new Response("<html>Bad Gateway</html>", { status: 502 }),
    });
    respondWith("in_review");
    const wrapper = await mountPage({ route });

    await advancePolls(1);
    expect(shownStatus(wrapper)).toBe("pending");
    expect(wrapper.find('[data-testid="submission-error"]').exists()).toBe(false);

    await advancePolls(1);
    expect(shownStatus(wrapper)).toBe("in_review");
    expect(apiState.current!.GET).toHaveBeenCalledTimes(3);
    wrapper.unmount();
  });

  it("does not poll while the tab is hidden", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    respondWith("pending", "in_review");
    const wrapper = await mountPage({ route });

    await advancePolls(3);
    expect(apiState.current!.GET).toHaveBeenCalledTimes(1);
    wrapper.unmount();
  });
});

describe("submission page cancel", () => {
  it("refreshes to canceled after a confirmed cancel", async () => {
    apiState.current!.GET.mockResolvedValueOnce(
      apiResult.ok(makeSubmissionDetail({ status: "in_review", canCancel: true })),
    ).mockResolvedValueOnce(
      apiResult.ok(makeSubmissionDetail({ status: "canceled", canCancel: false })),
    );
    apiState.current!.POST.mockResolvedValue(
      apiResult.ok(makeSubmissionDetail({ status: "canceled" })),
    );
    const wrapper = await mountPage({ route, attachTo: document.body });

    await wrapper.get('[data-testid="cancel-submission"]').trigger("click");
    await flushPromises();
    document.body.querySelector<HTMLButtonElement>('[data-testid="confirm-submit"]')!.click();
    await flushPromises();

    expect(apiState.current!.POST).toHaveBeenCalledOnce();
    expect(apiState.current!.GET).toHaveBeenCalledTimes(2);
    expect(shownStatus(wrapper)).toBe("canceled");
    expect(wrapper.find('[data-testid="cancel-submission"]').exists()).toBe(false);
    wrapper.unmount();
  });
});

describe("submission page errors and return link", () => {
  it("shows the not found state on a 404", async () => {
    apiState.current!.GET.mockResolvedValue({
      error: { statusCode: 404, error: "Not Found", message: "Submission not found" },
      response: new Response(null, { status: 404 }),
    });
    const wrapper = await mountPage({ route });

    expect(wrapper.find('[data-testid="submission-not-found"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="submission-error"]').exists()).toBe(false);
  });

  it("offers the way back to NetLogo for an allowed return url", async () => {
    respondWith("in_review");
    const returnUrl = "http://localhost:9123/done";
    const wrapper = await mountPage({
      route: `${route}?return=${encodeURIComponent(returnUrl)}`,
    });

    expect(wrapper.find(`a[href="${returnUrl}"]`).exists()).toBe(true);
  });
});

describe("submission page status strip", () => {
  it("shows the received line once after the redirect from /submit", async () => {
    respondWith("pending");
    await useRouter().push({ path: route, state: { submissionReceived: true } });
    const wrapper = await mountPage({ route });

    await vi.waitFor(() =>
      expect(wrapper.find('[data-testid="submission-received"]').exists()).toBe(true),
    );
    expect(window.history.state.submissionReceived).toBe(false);

    await wrapper.get('[data-testid="dismiss-received"]').trigger("click");
    expect(wrapper.find('[data-testid="submission-received"]').exists()).toBe(false);
  });

  it.each(["rejected", "failed", "error"] as const)(
    "offers a resubmit of a %s submission through /submit?from=",
    async (status) => {
      respondWith(status);
      const wrapper = await mountPage({ route });

      expect(wrapper.get('[data-testid="resubmit-submission"]').attributes("href")).toBe(
        "/submit?from=sub-1",
      );
    },
  );

  it("shows no strip to a viewer who is not the author", async () => {
    const moderator = makeUser({ id: "mod-1" });
    userState.current = {
      ...moderator,
      isLoggedIn: true,
      user: moderator,
      session: makeSession(moderator.id),
    };
    respondWith("rejected");
    const wrapper = await mountPage({ route });

    expect(wrapper.find('[data-testid="strip-title"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="resubmit-submission"]').exists()).toBe(false);
  });
});

describe("submission page more states", () => {
  it("shows the generic error state, not the not found state, for any other failure", async () => {
    apiState.current!.GET.mockResolvedValue(apiResult.err(500, "Boom"));

    const wrapper = await mountPage({ route });

    expect(wrapper.find('[data-testid="submission-error"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="submission-not-found"]').exists()).toBe(false);
  });

  it("offers no way back to NetLogo for a return url on another host", async () => {
    respondWith("in_review");

    const wrapper = await mountPage({
      route: `${route}?return=${encodeURIComponent("https://evil.example/done")}`,
    });

    expect(wrapper.find('[data-testid="return-to-netlogo"]').exists()).toBe(false);
    expect(wrapper.find('a[href="https://evil.example/done"]').exists()).toBe(false);
  });

  it("links an approved submission to its package", async () => {
    apiState.current!.GET.mockResolvedValue(
      apiResult.ok(makeSubmissionDetail({ status: "approved", name: "gis-tools" })),
    );

    const wrapper = await mountPage({ route });

    expect(wrapper.find('a[href="/packages/gis-tools"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="resubmit-submission"]').exists()).toBe(false);
  });

  it("offers cancel only when the API allows it", async () => {
    apiState.current!.GET.mockResolvedValue(
      apiResult.ok(makeSubmissionDetail({ status: "in_review", canCancel: false })),
    );

    const wrapper = await mountPage({ route });

    expect(wrapper.find('[data-testid="cancel-submission"]').exists()).toBe(false);
  });

  it("offers cancel to the author when the API allows it", async () => {
    apiState.current!.GET.mockResolvedValue(
      apiResult.ok(makeSubmissionDetail({ status: "in_review", canCancel: true })),
    );

    const wrapper = await mountPage({ route });

    expect(wrapper.find('[data-testid="cancel-submission"]').exists()).toBe(true);
  });

  it("shows a moderator who is not the author the decision panel and no strip", async () => {
    const moderator = makeUser({ id: "mod-1", systemRole: "moderator" });
    userState.current = {
      ...moderator,
      isLoggedIn: true,
      user: moderator,
      session: makeSession(moderator.id),
    };
    apiState.current!.GET.mockResolvedValue(
      apiResult.ok(makeSubmissionDetail({ status: "in_review", canDecide: true })),
    );

    const wrapper = await mountPage({ route });

    expect(wrapper.find('[data-testid="strip-title"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="approve-submission"]').exists()).toBe(true);
  });
});
