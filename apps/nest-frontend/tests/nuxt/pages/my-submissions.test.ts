import { beforeEach, describe, expect, it, vi } from "vitest";
import { mockNuxtImport, mountSuspended } from "@nuxt/test-utils/runtime";
import SubmissionStatusSelect from "~/components/submission/SubmissionStatusSelect.vue";
import MySubmissionsPage from "~/pages/submissions/index.vue";
import { apiResult, makeApiClientMock, type ApiClientMock } from "~~/tests/helpers/mockApi";
import { makeSession, makeUser } from "~~/tests/helpers/mockUser";
import { makeSubmissionDetail } from "~~/tests/helpers/submissions";

const { apiState, userState } = vi.hoisted(() => ({
  apiState: { current: null as ApiClientMock | null },
  userState: { current: null as unknown },
}));

mockNuxtImport("useApi", () => () => apiState.current!.client);
mockNuxtImport("useUser", () => () => computed(() => userState.current));

beforeEach(() => {
  clearNuxtData();
  const user = makeUser({ id: "user-42", systemRole: "moderator" });
  userState.current = { ...user, isLoggedIn: true, user, session: makeSession(user.id) };
  apiState.current = makeApiClientMock();
  apiState.current.GET.mockResolvedValue(
    apiResult.ok({
      count: 1,
      limit: 20,
      page: 0,
      data: [makeSubmissionDetail({ id: "sub-7", name: "flocking-tools" })],
    }),
  );
});

function lastQuery() {
  const [path, options] = apiState.current!.GET.mock.calls.at(-1)!;
  expect(path).toBe("/api/v1/submissions");
  return options.params.query;
}

describe("my submissions page", () => {
  it("lists only the session user's submissions, even for a moderator", async () => {
    const wrapper = await mountSuspended(MySubmissionsPage, { route: "/submissions" });

    expect(lastQuery()).toMatchObject({ authorId: "user-42", page: 0 });
    expect(lastQuery().status).toBeUndefined();
    expect(
      wrapper.get('a[href="/submissions/sub-7"] [data-testid="row-name"]').text(),
    ).toBe("flocking-tools");
  });

  it("reads the status filter and the one based page from the url", async () => {
    await mountSuspended(MySubmissionsPage, { route: "/submissions?status=in_review&page=3" });

    expect(lastQuery()).toMatchObject({ authorId: "user-42", status: "in_review", page: 2 });
  });

  it("ignores an unknown status and a bad page in the url", async () => {
    await mountSuspended(MySubmissionsPage, { route: "/submissions?status=bogus&page=-4" });

    expect(lastQuery().status).toBeUndefined();
    expect(lastQuery().page).toBe(0);
  });

  it("offers to submit a package when there are no submissions", async () => {
    apiState.current!.GET.mockResolvedValue(apiResult.ok({ count: 0, limit: 20, page: 0, data: [] }));

    const wrapper = await mountSuspended(MySubmissionsPage, { route: "/submissions" });

    expect(wrapper.find('[data-testid="submissions-empty"]').exists()).toBe(true);
    expect(wrapper.find('a[href="/submit"]').exists()).toBe(true);
  });

  it("shows a failed load as neither rows nor the empty state", async () => {
    apiState.current!.GET.mockResolvedValue(apiResult.err(500, "Boom"));

    const wrapper = await mountSuspended(MySubmissionsPage, { route: "/submissions" });

    expect(wrapper.find('[data-testid="my-submissions-error"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="submissions-empty"]').exists()).toBe(false);
    expect(wrapper.find('a[href^="/submissions/"]').exists()).toBe(false);
  });

  it("puts the chosen status in the URL and starts again from the first page", async () => {
    const wrapper = await mountSuspended(MySubmissionsPage, { route: "/submissions?page=3" });

    wrapper.getComponent(SubmissionStatusSelect).vm.$emit("update:modelValue", "approved");

    await vi.waitFor(() =>
      expect(useRouter().currentRoute.value.query).toEqual({ status: "approved" }),
    );
  });

  it("drops the status from the URL when all submissions are chosen again", async () => {
    const wrapper = await mountSuspended(MySubmissionsPage, {
      route: "/submissions?status=rejected&page=2",
    });

    wrapper.getComponent(SubmissionStatusSelect).vm.$emit("update:modelValue", null);

    await vi.waitFor(() => expect(useRouter().currentRoute.value.query).toEqual({}));
  });
});
