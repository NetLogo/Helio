import { mockNuxtImport } from "@nuxt/test-utils/runtime";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  approveSubmission,
  cancelSubmission,
  createSubmission,
  fetchMySubmissions,
  fetchSubmission,
  fetchSubmissions,
  rejectSubmission,
} from "~/features/submissions/api";
import type { SubmissionMetadata } from "~/features/submissions/types";
import { jsonResponse, stubApiFetch } from "~~/tests/helpers/mockApi";
import { makeUser } from "~~/tests/helpers/mockUser";

const { userState } = vi.hoisted(() => ({
  userState: { current: null as unknown },
}));

mockNuxtImport("useUser", () => () => computed(() => userState.current));

const metadata: SubmissionMetadata = {
  name: "gis-tools",
  version: "1.2.0",
  displayName: "GIS Tools",
  shortDescription: "Read shapefiles",
  longDescription: "Reads shapefiles into patches.",
  contributors: ["Ada Lovelace"],
  license: "MIT",
};

function signIn(id: string) {
  const user = makeUser({ id });
  userState.current = { ...user, isLoggedIn: true, user, session: {} };
}

beforeEach(() => {
  userState.current = { isLoggedIn: false, user: null, session: null };
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("createSubmission", () => {
  it("posts the metadata part before the file part", async () => {
    const api = await stubApiFetch(() => jsonResponse({ id: "s-1" }));

    await createSubmission(metadata, new File(["zip"], "bundle.zip"), "token-1");

    const request = api.lastRequest();
    const body = await request.formData();
    expect(request.method).toBe("POST");
    expect(new URL(request.url).pathname).toBe("/api/v1/submissions");
    expect([...body.keys()]).toEqual(["metadata", "file"]);
    expect(JSON.parse(body.get("metadata") as string)).toEqual(metadata);
    expect((body.get("file") as File).name).toBe("bundle.zip");
  });

  it("rejects with the response status", async () => {
    await stubApiFetch(() => jsonResponse({ message: "Version exists" }, 409));

    await expect(createSubmission(metadata, new File(["zip"], "bundle.zip"), "token-1")).rejects.toMatchObject({
      statusCode: 409,
    });
  });
});

describe("fetchMySubmissions", () => {
  it("narrows the list to the session user", async () => {
    signIn("user-42");
    const api = await stubApiFetch(() => jsonResponse({ count: 0, limit: 20, page: 1, data: [] }));

    await fetchMySubmissions(1, "in_review");

    expect(Object.fromEntries(new URL(api.lastRequest().url).searchParams)).toMatchObject({
      page: "1",
      status: "in_review",
      authorId: "user-42",
    });
  });

  it("refuses to list without a session", async () => {
    const api = await stubApiFetch(() => jsonResponse({ count: 0, limit: 20, page: 0, data: [] }));

    await expect(fetchMySubmissions(0)).rejects.toMatchObject({ status: 401 });
    expect(api.fetchMock).not.toHaveBeenCalled();
  });
});

describe("submission endpoints through the real client", () => {
  async function readJsonBody(request: Request) {
    return JSON.parse(await request.clone().text());
  }

  it("fetchSubmissions passes page, status, author and order as query parameters", async () => {
    const api = await stubApiFetch(() => jsonResponse({ count: 0, limit: 20, page: 3, data: [] }));

    await fetchSubmissions({ page: 3, status: "rejected", authorId: "user-1", order: "asc" });

    const { searchParams, pathname } = new URL(api.lastRequest().url);
    expect(pathname).toBe("/api/v1/submissions");
    expect(Object.fromEntries(searchParams)).toMatchObject({
      page: "3",
      status: "rejected",
      authorId: "user-1",
      order: "asc",
    });
    expect(Number(searchParams.get("limit"))).toBeGreaterThan(0);
  });

  it("fetchSubmissions leaves unset filters out", async () => {
    const api = await stubApiFetch(() => jsonResponse({ count: 0, limit: 20, page: 0, data: [] }));

    await fetchSubmissions({ page: 0 });

    const { searchParams } = new URL(api.lastRequest().url);
    expect([...searchParams.keys()].sort()).toEqual(["limit", "page"]);
  });

  it("fetchSubmission requests one submission by id", async () => {
    const api = await stubApiFetch(() => jsonResponse({ id: "s-1" }));

    await expect(fetchSubmission("s-1")).resolves.toEqual({ id: "s-1" });

    expect(new URL(api.lastRequest().url).pathname).toBe("/api/v1/submissions/s-1");
  });

  it("fetchSubmission rejects with 404 for an unknown id", async () => {
    await stubApiFetch(() => jsonResponse({ message: "Not found" }, 404));

    await expect(fetchSubmission("nope")).rejects.toMatchObject({ statusCode: 404 });
  });

  it("cancelSubmission posts to the cancel endpoint", async () => {
    const api = await stubApiFetch(() => jsonResponse({ id: "s-1", status: "cancelled" }));

    await cancelSubmission("s-1");

    expect(api.lastRequest().method).toBe("POST");
    expect(new URL(api.lastRequest().url).pathname).toBe("/api/v1/submissions/s-1/cancel");
  });

  it("approveSubmission sends the note when one is given", async () => {
    const api = await stubApiFetch(() => jsonResponse({ id: "s-1" }));

    await approveSubmission("s-1", "Looks good");

    expect(new URL(api.lastRequest().url).pathname).toBe("/api/v1/submissions/s-1/approve");
    expect(await readJsonBody(api.lastRequest())).toEqual({ note: "Looks good" });
  });

  it("approveSubmission sends no note when none is given", async () => {
    const api = await stubApiFetch(() => jsonResponse({ id: "s-1" }));

    await approveSubmission("s-1");

    expect(await api.lastRequest().clone().text()).not.toContain("note");
  });

  it("rejectSubmission sends the note to the reject endpoint", async () => {
    const api = await stubApiFetch(() => jsonResponse({ id: "s-1" }));

    await rejectSubmission("s-1", "Missing license");

    expect(new URL(api.lastRequest().url).pathname).toBe("/api/v1/submissions/s-1/reject");
    expect(await readJsonBody(api.lastRequest())).toEqual({ note: "Missing license" });
  });

  it("rejectSubmission rejects with the status when the backend refuses", async () => {
    await stubApiFetch(() => jsonResponse({ message: "Already decided" }, 409));

    await expect(rejectSubmission("s-1", "No")).rejects.toMatchObject({ statusCode: 409 });
  });
});
