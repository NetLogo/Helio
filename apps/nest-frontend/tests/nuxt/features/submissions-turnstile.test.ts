import { mockNuxtImport } from "@nuxt/test-utils/runtime";
import { describe, expect, it, vi } from "vitest";
import { createSubmission } from "~/features/submissions/api";
import { apiResult, makeApiClientMock } from "~~/tests/helpers/mockApi";

const { api } = vi.hoisted(() => ({ api: { current: null as ReturnType<typeof makeApiClientMock> | null } }));

mockNuxtImport("useApi", () => () => api.current!.client);

describe("createSubmission", () => {
  it("sends the turnstile token as the cf-turnstile-response header", async () => {
    api.current = makeApiClientMock();
    api.current.POST.mockResolvedValue(apiResult.ok({ id: "s-1" }));

    await createSubmission(
      {
        name: "gis-tools",
        version: "1.2.0",
        displayName: "GIS Tools",
        shortDescription: "Read shapefiles",
        longDescription: "Reads shapefiles into patches.",
        contributors: ["Ada Lovelace"],
        license: "MIT",
      },
      new File(["zip"], "bundle.zip"),
      "token-1",
    );

    const [, options] = api.current.POST.mock.calls[0]!;
    expect(options.headers).toEqual({ "cf-turnstile-response": "token-1" });
  });
});
