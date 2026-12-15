import { afterEach, describe, expect, it, vi } from "vitest";

async function initClientRespondingWith(status: number) {
  vi.resetModules();
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(JSON.stringify({ message: "nope" }), { status })),
  );
  const mod = await import("~/composables/api/useApi");
  mod.initApi("http://api.test");
  return mod.useApi();
}

describe("useApi (browser path)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("throws if initApi has not been called", async () => {
    vi.resetModules();
    const mod = await import("~/composables/api/useApi");
    expect(() => mod.useApi()).toThrow(/API client not initialized/);
  });

  it("sends a 401 to log in with the current path as next and clears the session", async () => {
    const push = vi.spyOn(useRouter(), "push").mockResolvedValue(undefined);
    useNuxtApp().$auth.session.data.value = { user: {}, session: {} } as never;
    const next = useRouter().currentRoute.value.fullPath;
    const client = await initClientRespondingWith(401);

    const result = await client.GET("/api/v1/packages", { params: { query: {} } });

    expect(result.response.status).toBe(401);
    expect(push).toHaveBeenCalledWith({ path: "/login", query: { next } });
    expect(useNuxtApp().$auth.session.data.value).toBeNull();
  });

  it("leaves navigation and the session alone on a 403", async () => {
    const push = vi.spyOn(useRouter(), "push").mockResolvedValue(undefined);
    const session = { user: {}, session: {} } as never;
    useNuxtApp().$auth.session.data.value = session;
    const client = await initClientRespondingWith(403);

    await client.GET("/api/v1/packages", { params: { query: {} } });

    expect(push).not.toHaveBeenCalled();
    expect(useNuxtApp().$auth.session.data.value).toBe(session);
  });
});
