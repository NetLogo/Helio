import { vi, type Mock } from "vitest";

type Result<T> = { data?: T; error?: unknown; response: Response };

function ok<T>(data: T): Result<T> {
  return {
    data,
    response: new Response(JSON.stringify(data), { status: 200 }),
  };
}

function noContent(): Result<never> {
  return { response: new Response(null, { status: 204 }) };
}

function err(status = 500, message = "error"): Result<never> {
  return {
    error: { message },
    response: new Response(JSON.stringify({ message }), { status }),
  };
}

export function makeApiClientMock() {
  const GET: Mock = vi.fn();
  const POST: Mock = vi.fn();
  const PUT: Mock = vi.fn();
  const PATCH: Mock = vi.fn();
  const DELETE: Mock = vi.fn();
  const client = { GET, POST, PUT, PATCH, DELETE };
  return { client, GET, POST, PUT, PATCH, DELETE };
}

export const apiResult = { ok, noContent, err };
export type ApiClientMock = ReturnType<typeof makeApiClientMock>;

export async function stubApiFetch(handler: (request: Request) => Response | Promise<Response>) {
  const fetchMock = vi.fn(async (request: Request) => handler(request));
  vi.stubGlobal("fetch", fetchMock);
  const { initApi } = await import("~/composables/api/useApi");
  initApi("http://api.test");
  return {
    fetchMock,
    lastRequest: () => fetchMock.mock.calls.at(-1)![0],
  };
}

export function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}
