import { describe, expect, it } from "vitest";
import { createApiError, getErrorStatus, handleApiError } from "~/utils/errors";

describe("createApiError", () => {
  it("includes the 'when' context and correlation id when present", () => {
    const err = createApiError(
      { statusCode: 500, message: "Server error", correlationId: "abc-123" } as never,
      "fetching the package",
    );
    expect(err.message).toContain("fetching the package");
    expect(err.message).toContain("abc-123");
  });

  it("omits the correlation id when the backend sent none", () => {
    const withId = createApiError({ statusCode: 500, message: "Server error", correlationId: "abc-123" } as never);
    const without = createApiError({ statusCode: 500, message: "Server error" } as never);

    expect(without.message).not.toContain("abc-123");
    expect(without.message.length).toBeLessThan(withId.message.length);
  });

  it("appends the whatNow guidance when provided", () => {
    const err = createApiError(
      { statusCode: 500, message: "Server error" } as never,
      undefined,
      "Guidance text.",
    );
    expect(err.message).toContain("Server error");
    expect(err.message.endsWith("Guidance text.")).toBe(true);
  });

  it("carries the status and the error payload", () => {
    const payload = { statusCode: 403, message: "Forbidden", correlationId: "xyz" };
    const err = createApiError(payload as never);
    expect(err.statusCode).toBe(403);
    expect(err.data).toMatchObject(payload);
  });
});

describe("getErrorStatus", () => {
  it("reads statusCode from a wrapped Nuxt error", () => {
    expect(getErrorStatus({ statusCode: 403 })).toBe(403);
  });

  it("falls back to status", () => {
    expect(getErrorStatus({ status: 404 })).toBe(404);
  });

  it("falls back to a nested response status", () => {
    expect(getErrorStatus({ response: { status: 401 } })).toBe(401);
  });

  it("prefers statusCode over status over the nested response status", () => {
    expect(getErrorStatus({ statusCode: 1, status: 2, response: { status: 3 } })).toBe(1);
    expect(getErrorStatus({ status: 2, response: { status: 3 } })).toBe(2);
  });

  it("returns undefined for non-object errors and objects without a status", () => {
    expect(getErrorStatus(null)).toBeUndefined();
    expect(getErrorStatus("nope")).toBeUndefined();
    expect(getErrorStatus({})).toBeUndefined();
  });
});

function respond(status: number, error?: unknown) {
  return { error, response: new Response(null, { status }) };
}

function catchError(run: () => unknown) {
  try {
    run();
  } catch (error) {
    return error as Error & { statusCode?: number };
  }
  throw new Error("expected a throw");
}

describe("handleApiError", () => {
  it("returns the data of an ok response", () => {
    const ok = { data: { id: 1 }, response: new Response(null, { status: 200 }) };
    expect(handleApiError(ok)).toEqual({ id: 1 });
  });

  it("returns undefined for an ok response without a body", () => {
    expect(handleApiError({ response: new Response(null, { status: 204 }) })).toBeUndefined();
  });

  it("keeps the backend message and status of a JSON error", () => {
    const err = catchError(() =>
      handleApiError(respond(409, { message: "Version 1.2.0 already exists" }), "submitting"),
    );
    expect(err.statusCode).toBe(409);
    expect(err.message).toContain("Version 1.2.0 already exists");
    expect(err.message).toContain("submitting");
  });

  it.each([413, 502, 503, 504] as const)(
    "builds the error from the status when a %i body is not JSON",
    (status) => {
      const err = catchError(() => handleApiError(respond(status, "<html>proxy</html>")));
      expect(err.statusCode).toBe(status);
      expect(err.message.length).toBeGreaterThan(0);
      expect(err.message).not.toContain("<html>");
    },
  );

  it("treats a body whose message is not a string like a missing body", () => {
    const withBadMessage = catchError(() => handleApiError(respond(404, { message: 12345 })));
    const withoutBody = catchError(() => handleApiError(respond(404)));

    expect(withBadMessage.message).not.toContain("12345");
    expect(withBadMessage.message).toBe(withoutBody.message);
    expect(withBadMessage.statusCode).toBe(404);
  });

  it("throws on a failed response with an empty body", () => {
    const err = catchError(() => handleApiError(respond(418)));
    expect(err.statusCode).toBe(418);
    expect(err.message).toContain("418");
  });

  it("words a status with a dedicated message without echoing the status code", () => {
    const tooLarge = catchError(() => handleApiError(respond(413)));
    const unknown = catchError(() => handleApiError(respond(418)));

    expect(tooLarge.message).not.toContain("413");
    expect(unknown.message).toContain("418");
  });

  it("adds log in advice to a 401 that a 403 with the same body does not get", () => {
    const body = { message: "Denied" };
    const expired = catchError(() => handleApiError(respond(401, body), "loading your submissions"));
    const forbidden = catchError(() => handleApiError(respond(403, body), "loading your submissions"));

    expect(expired.message).toContain("loading your submissions");
    expect(expired.message.startsWith(forbidden.message)).toBe(true);
    expect(expired.message.length).toBeGreaterThan(forbidden.message.length);
  });

  it("adds the what now advice to server errors only", () => {
    const serverError = catchError(() => handleApiError(respond(500, { message: "Boom" })));
    const conflict = catchError(() => handleApiError(respond(409, { message: "Boom" })));

    expect(serverError.message.startsWith(conflict.message)).toBe(true);
    expect(serverError.message.length).toBeGreaterThan(conflict.message.length);
  });
});
