import { mockNuxtImport } from "@nuxt/test-utils/runtime";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useApi } from "~/composables/api/useApi";
import apiPlugin from "~/plugins/api";
import authPlugin from "~/plugins/auth";

const { fetchSession } = vi.hoisted(() => ({
  fetchSession: vi.fn(async () => ({ data: null, error: null })),
}));

mockNuxtImport("useRuntimeConfig", (original) => {
  return (...args: Parameters<typeof useRuntimeConfig>) => {
    const config = (original as typeof useRuntimeConfig)(...args);
    return {
      ...config,
      apiBase: "http://nlpm-backend:3000",
      public: {
        ...config.public,
        apiBase: "https://public.test",
        authApiBase: "https://login.test/api/auth",
      },
    };
  };
});
mockNuxtImport("useFetch", () => fetchSession);

describe("browser API routing", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it("uses the public API even when a private origin is configured", async () => {
    const fetch = vi.fn(async (_request: Request) => Response.json({}));
    vi.stubGlobal("fetch", fetch);
    await apiPlugin(useNuxtApp());

    await useApi().GET("/api/v1/packages", { params: { query: {} } });

    expect(fetch.mock.calls[0]?.[0].url).toBe("https://public.test/api/v1/packages");
  });

  it("hydrates the session under a stable key using the public auth URL", async () => {
    await authPlugin(useNuxtApp());

    expect(fetchSession).toHaveBeenCalledWith(
      "https://login.test/api/auth/get-session",
      expect.objectContaining({ key: "auth-session", credentials: "include" }),
    );
  });
});
