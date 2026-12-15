import { computed } from "vue";
import { describe, expect, it, beforeEach, vi } from "vitest";
import { mockNuxtImport, mountSuspended } from "@nuxt/test-utils/runtime";
import { flushPromises } from "@vue/test-utils";
import PackageLongDescription from "~/components/package/PackageLongDescription.vue";
import PackageVersionsTable from "~/components/package/PackageVersionsTable.vue";
import PackagePage from "~/pages/packages/[name]/index.vue";
import VersionPage from "~/pages/packages/[name]/versions/[version].vue";
import { apiResult, makeApiClientMock, type ApiClientMock } from "~~/tests/helpers/mockApi";
import { makeSession, makeUser } from "~~/tests/helpers/mockUser";

const { apiState, showErrorMock, userState } = vi.hoisted(() => ({
  userState: { current: { isLoggedIn: false, user: null, session: null } as Record<string, unknown> },
  apiState: { current: null as ApiClientMock | null },
  showErrorMock: vi.fn(),
}));

mockNuxtImport("useApi", () => () => apiState.current!.client);
mockNuxtImport("showError", () => showErrorMock);
mockNuxtImport("useUser", () => () => computed(() => userState.current));

function signInAs(systemRole: "user" | "moderator" | "admin", id?: string) {
  const user = makeUser({ systemRole, ...(id ? { id } : {}) });
  userState.current = { ...user, isLoggedIn: true, user, session: makeSession(user.id) };
}

const version = {
  name: "flocking-tools",
  version: "1.0.0",
  displayName: "Flocking Tools",
  shortDescription: "Helpers for flocking models.",
  longDescription: "",
  homepage: null,
  license: "MIT",
  contributors: [],
  publishedAt: "2026-11-01T12:00:00.000Z",
  bundleUrl: "https://cdn.example.com/bundle",
  lockfileUrl: "https://cdn.example.com/lockfile",
};

const authorId = "author-1";

const pkg = {
  name: version.name,
  author: { id: authorId, name: "Ada Lovelace" },
  latest: version,
  versions: [{ version: version.version, publishedAt: version.publishedAt }],
};

function respondWith(status: number, message: string) {
  apiState.current!.GET.mockResolvedValue(apiResult.err(status, message));
}

const packageRoute = `/packages/${pkg.name}`;
const versionRoute = `/packages/${pkg.name}/versions/1.0.0`;

beforeEach(() => {
  apiState.current = makeApiClientMock();
  showErrorMock.mockReset();
  clearNuxtData();
  userState.current = { isLoggedIn: false, user: null, session: null };
});

describe("package detail page", () => {
  it("replaces the backend message with its own for a 404", async () => {
    respondWith(404, "Package missing not found");

    await mountSuspended(PackagePage, { route: "/packages/missing" });

    const [shown] = showErrorMock.mock.calls[0]!;
    expect(shown.status).toBe(404);
    expect(shown.message).not.toContain("missing");
  });

  it("passes any other failure through unchanged", async () => {
    respondWith(500, "Boom");

    await mountSuspended(PackagePage, { route: "/packages/broken" });

    const [shown] = showErrorMock.mock.calls[0]!;
    expect(shown).toMatchObject({ statusCode: 500 });
    expect(shown.message).toContain("Boom");
  });

  it("requests the package named in the route", async () => {
    apiState.current!.GET.mockResolvedValue(apiResult.ok(pkg));

    await mountSuspended(PackagePage, { route: "/packages/flocking-tools" });

    expect(apiState.current!.GET).toHaveBeenCalledWith("/api/v1/packages/{name}", {
      params: { path: { name: "flocking-tools" } },
    });
  });

  it("switches between the about text and the versions table", async () => {
    apiState.current!.GET.mockResolvedValue(apiResult.ok(pkg));
    const wrapper = await mountSuspended(PackagePage, {
      route: packageRoute,
      attachTo: document.body,
    });
    const about = wrapper.findComponent(PackageLongDescription);
    const versions = wrapper.findComponent(PackageVersionsTable);
    expect(about.isVisible()).toBe(true);
    expect(versions.isVisible()).toBe(false);

    await wrapper.findAll('[role="tab"]')[1]!.trigger("mousedown", { button: 0 });
    await flushPromises();

    expect(about.isVisible()).toBe(false);
    expect(versions.isVisible()).toBe(true);
    wrapper.unmount();
  });
});

describe("package detail owner action", () => {
  beforeEach(() => {
    apiState.current!.GET.mockResolvedValue(apiResult.ok(pkg));
  });

  it("offers Submit a new version to the package author, prefilled with the name", async () => {
    signInAs("user", authorId);

    const wrapper = await mountSuspended(PackagePage, { route: packageRoute });

    const button = wrapper.get('[data-testid="submit-new-version"]');
    expect(button.attributes("href")).toBe("/submit?name=flocking-tools");
  });

  it("hides Submit a new version from another user", async () => {
    signInAs("user", "someone-else");

    const wrapper = await mountSuspended(PackagePage, { route: packageRoute });

    expect(wrapper.find('[data-testid="package-name"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="submit-new-version"]').exists()).toBe(false);
  });

  it("hides Submit a new version from a moderator who is not the author", async () => {
    signInAs("moderator", "mod-1");

    const wrapper = await mountSuspended(PackagePage, { route: packageRoute });

    expect(wrapper.find('[data-testid="submit-new-version"]').exists()).toBe(false);
  });

  it("lets a moderator unpublish from the versions table", async () => {
    signInAs("moderator");

    const wrapper = await mountSuspended(PackagePage, { route: packageRoute });

    expect(wrapper.findAll('[data-testid="unpublish-version"]')).toHaveLength(pkg.versions.length);
  });

  it("keeps the versions table read only for a user", async () => {
    signInAs("user");

    const wrapper = await mountSuspended(PackagePage, { route: packageRoute });

    expect(wrapper.find('[data-testid="unpublish-version"]').exists()).toBe(false);
  });

  it("hides Submit a new version from a signed out visitor", async () => {
    const wrapper = await mountSuspended(PackagePage, { route: packageRoute });

    expect(wrapper.find('[data-testid="package-name"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="submit-new-version"]').exists()).toBe(false);
  });
});

describe("package version page", () => {
  function descriptionText() {
    const description = document.body.querySelector('[data-testid="confirm-description"]');
    expect(description).not.toBeNull();
    return description!.textContent;
  }

  it("replaces the backend message with its own for a 404", async () => {
    respondWith(404, "Version 9.9.9 not found");

    await mountSuspended(VersionPage, { route: "/packages/flocking-tools/versions/9.9.9" });

    const [shown] = showErrorMock.mock.calls[0]!;
    expect(shown.status).toBe(404);
    expect(shown.message).not.toContain("9.9.9");
  });

  it("passes any other failure through unchanged", async () => {
    respondWith(500, "Boom");

    await mountSuspended(VersionPage, { route: versionRoute });

    expect(showErrorMock.mock.calls[0]![0]).toMatchObject({ statusCode: 500 });
  });

  it("requests the version named in the URL", async () => {
    respondWith(404, "Version not found");

    await mountSuspended(VersionPage, {
      route: "/packages/flocking-tools/versions/1.0.0",
    });

    expect(apiState.current!.GET).toHaveBeenCalledWith(
      "/api/v1/packages/{name}/versions/{version}",
      { params: { path: { name: "flocking-tools", version: "1.0.0" } } },
    );
  });

  it("offers Unpublish to a moderator and names the package author", async () => {
    signInAs("moderator");
    apiState.current!.GET.mockImplementation(async (path: string) =>
      apiResult.ok(path === "/api/v1/packages/{name}" ? pkg : version),
    );

    const wrapper = await mountSuspended(VersionPage, {
      route: versionRoute,
      attachTo: document.body,
    });
    await wrapper.get('[data-testid="unpublish-version"]').trigger("click");
    await flushPromises();

    expect(descriptionText()).toContain("Ada Lovelace");
    wrapper.unmount();
  });

  it("still offers Unpublish when the package lookup fails", async () => {
    signInAs("moderator");
    apiState.current!.GET.mockImplementation(async (path: string) =>
      path === "/api/v1/packages/{name}" ? apiResult.err(500, "Boom") : apiResult.ok(version),
    );

    const wrapper = await mountSuspended(VersionPage, {
      route: versionRoute,
      attachTo: document.body,
    });
    await flushPromises();
    await wrapper.get('[data-testid="unpublish-version"]').trigger("click");
    await flushPromises();

    expect(descriptionText()).not.toContain("Ada Lovelace");
    expect(document.body.querySelector('[data-testid="confirm-submit"]')).not.toBeNull();
    wrapper.unmount();
  });

  it("hides Unpublish from a user", async () => {
    signInAs("user");
    apiState.current!.GET.mockResolvedValue(apiResult.ok(version));

    const wrapper = await mountSuspended(VersionPage, { route: versionRoute });

    expect(wrapper.find('[data-testid="unpublish-version"]').exists()).toBe(false);
  });
});
