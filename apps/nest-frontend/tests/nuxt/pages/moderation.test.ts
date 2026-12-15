import { beforeEach, describe, expect, it, vi } from "vitest";
import { mockNuxtImport, mountSuspended } from "@nuxt/test-utils/runtime";
import SubmissionStatusSelect from "~/components/submission/SubmissionStatusSelect.vue";
import ModerationPage from "~/pages/moderation/index.vue";
import { apiResult, makeApiClientMock, type ApiClientMock } from "~~/tests/helpers/mockApi";
import { makeSession, makeUser } from "~~/tests/helpers/mockUser";
import { makeSubmissionDetail } from "~~/tests/helpers/submissions";

const { apiState, userState } = vi.hoisted(() => ({
  apiState: { current: null as ApiClientMock | null },
  userState: { current: null as unknown },
}));

mockNuxtImport("useApi", () => () => apiState.current!.client);
mockNuxtImport("useUser", () => () => computed(() => userState.current));

function signInAs(systemRole: "admin" | "moderator" | "user") {
  const user = makeUser({ id: "mod-1", systemRole });
  userState.current = { ...user, isLoggedIn: true, user, session: makeSession(user.id) };
}

function lastQuery() {
  const [path, options] = apiState.current!.GET.mock.calls.at(-1)!;
  expect(path).toBe("/api/v1/submissions");
  return options.params.query;
}

beforeEach(() => {
  clearNuxtData();
  apiState.current = makeApiClientMock();
  apiState.current.GET.mockResolvedValue(
    apiResult.ok({
      count: 1,
      limit: 20,
      page: 0,
      data: [
        makeSubmissionDetail({
          id: "sub-3",
          name: "sound-fx",
          status: "in_review",
          author: { id: "user-5", name: "Ada Author" },
        }),
      ],
    }),
  );
});

describe("moderation page", () => {
  it("refuses a user with a 403", async () => {
    signInAs("user");

    await mountSuspended(ModerationPage, { route: "/moderation" }).catch(() => undefined);

    expect(useError().value).toMatchObject({ status: 403 });
    expect(apiState.current!.GET).not.toHaveBeenCalled();
  });

  it("shows a moderator everyone's submissions in review", async () => {
    signInAs("moderator");
    const wrapper = await mountSuspended(ModerationPage, { route: "/moderation" });

    expect(lastQuery()).toMatchObject({ status: "in_review", page: 0, order: "asc" });
    expect(lastQuery().authorId).toBeUndefined();
    expect(
      wrapper.get('a[href="/submissions/sub-3"] [data-testid="row-name"]').text(),
    ).toBe("sound-fx");
    expect(wrapper.get('[data-testid="row-author"]').text()).toContain("Ada Author");
  });

  it("filters by another status from the url", async () => {
    signInAs("admin");
    await mountSuspended(ModerationPage, { route: "/moderation?status=rejected&page=2" });

    expect(lastQuery()).toMatchObject({ status: "rejected", page: 1 });
    expect(lastQuery().order).toBeUndefined();
  });

  it("shows each row's kind and what it replaces, without a status badge", async () => {
    signInAs("moderator");
    apiState.current!.GET.mockResolvedValue(
      apiResult.ok({
        count: 2,
        limit: 20,
        page: 0,
        data: [
          makeSubmissionDetail({
            id: "sub-old",
            status: "in_review",
            createdAt: "2026-10-28T10:00:00.000Z",
            existingPackage: {
              author: { id: "user-1", name: "Ada Lovelace" },
              sameAuthor: true,
              latest: {
                version: "1.1.0",
                publishedAt: "2026-07-02T10:00:00.000Z",
                bundleUrl: "https://public.example.com/bundle",
              },
            },
          }),
          makeSubmissionDetail({
            id: "sub-new",
            status: "in_review",
            createdAt: "2026-12-11T08:00:00.000Z",
            existingPackage: null,
          }),
        ],
      }),
    );

    const wrapper = await mountSuspended(ModerationPage, { route: "/moderation" });

    const oldRow = wrapper.get('a[href="/submissions/sub-old"]');
    expect(oldRow.get('[data-testid="row-kind"]').attributes("data-kind")).toBe("update");
    expect(oldRow.get('[data-testid="row-replaces"]').text()).toContain("1.1.0");
    expect(oldRow.find('[data-testid="status-badge"]').exists()).toBe(false);

    const newRow = wrapper.get('a[href="/submissions/sub-new"]');
    expect(newRow.get('[data-testid="row-kind"]').attributes("data-kind")).toBe("new");
    expect(newRow.find('[data-testid="row-replaces"]').exists()).toBe(false);
  });

  it("renders no waiting time for a submission with an unparseable creation date", async () => {
    signInAs("moderator");
    apiState.current!.GET.mockResolvedValue(
      apiResult.ok({
        count: 1,
        limit: 20,
        page: 0,
        data: [makeSubmissionDetail({ id: "sub-bad", status: "in_review", createdAt: "not a date" })],
      }),
    );

    const wrapper = await mountSuspended(ModerationPage, { route: "/moderation" });

    const row = wrapper.get('a[href="/submissions/sub-bad"]');
    expect(row.find('[data-testid="row-author"]').exists()).toBe(true);
    expect(row.find('[data-testid="row-waiting"]').exists()).toBe(false);
  });

  it("flags only the submissions that have waited a long time", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-11T12:00:00.000Z"));
    try {
      signInAs("moderator");
      apiState.current!.GET.mockResolvedValue(
        apiResult.ok({
          count: 2,
          limit: 20,
          page: 0,
          data: [
            makeSubmissionDetail({ id: "sub-fresh", status: "in_review", createdAt: "2026-12-11T12:00:00.000Z" }),
            makeSubmissionDetail({ id: "sub-stale", status: "in_review", createdAt: "2025-12-11T12:00:00.000Z" }),
          ],
        }),
      );

      const wrapper = await mountSuspended(ModerationPage, { route: "/moderation" });

      const waitingOf = (id: string) =>
        wrapper.get(`a[href="/submissions/${id}"] [data-testid="row-waiting"]`);
      expect(waitingOf("sub-fresh").attributes("data-long")).toBe("false");
      expect(waitingOf("sub-stale").attributes("data-long")).toBe("true");
    } finally {
      vi.useRealTimers();
    }
  });

  it("shows the selected status as its badge in the filter", async () => {
    signInAs("moderator");
    const wrapper = await mountSuspended(ModerationPage, { route: "/moderation?status=rejected" });

    const filter = wrapper.getComponent(SubmissionStatusSelect);
    expect(filter.get('[data-testid="status-badge"]').attributes("data-status")).toBe("rejected");
  });

  it("falls back to the in review queue for an unknown status", async () => {
    signInAs("moderator");

    const wrapper = await mountSuspended(ModerationPage, { route: "/moderation?status=bogus" });

    expect(lastQuery()).toMatchObject({ status: "in_review", order: "asc" });
    expect(
      wrapper
        .getComponent(SubmissionStatusSelect)
        .get('[data-testid="status-badge"]')
        .attributes("data-status"),
    ).toBe("in_review");
  });

  it("puts a chosen status in the URL and starts again from the first page", async () => {
    signInAs("moderator");
    const wrapper = await mountSuspended(ModerationPage, {
      route: "/moderation?status=rejected&page=3",
    });

    wrapper.getComponent(SubmissionStatusSelect).vm.$emit("update:modelValue", "approved");

    await vi.waitFor(() =>
      expect(useRouter().currentRoute.value.query).toEqual({ status: "approved" }),
    );
  });

  it("leaves the status out of the URL when the default queue is chosen", async () => {
    signInAs("moderator");
    const wrapper = await mountSuspended(ModerationPage, {
      route: "/moderation?status=rejected&page=2",
    });

    wrapper.getComponent(SubmissionStatusSelect).vm.$emit("update:modelValue", "in_review");

    await vi.waitFor(() => expect(useRouter().currentRoute.value.query).toEqual({}));
  });

  it("shows a failed load as neither rows nor an empty queue", async () => {
    signInAs("moderator");
    apiState.current!.GET.mockResolvedValue(apiResult.err(500, "Server error"));

    const wrapper = await mountSuspended(ModerationPage, { route: "/moderation" });

    expect(wrapper.find('[data-testid="moderation-error"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="queue-empty"]').exists()).toBe(false);
    expect(wrapper.find('a[href^="/submissions/"]').exists()).toBe(false);
  });

  it("shows the empty queue without the submit call to action", async () => {
    signInAs("moderator");
    apiState.current!.GET.mockResolvedValue(apiResult.ok({ count: 0, limit: 20, page: 0, data: [] }));

    const wrapper = await mountSuspended(ModerationPage, { route: "/moderation" });

    expect(wrapper.find('[data-testid="queue-empty"]').exists()).toBe(true);
    expect(wrapper.find('a[href="/submit"]').exists()).toBe(false);
  });
});
