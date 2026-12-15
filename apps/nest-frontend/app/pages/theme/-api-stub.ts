import type { Middleware } from "openapi-fetch";
import type { Ref } from "vue";
import httpStatus from "~/data/http-status.json";

export type StubOutcome = "success" | "failure";

const stubDelayMs = 1200;
const failureStatus = httpStatus.serviceUnavailable;

const publishableRoute = "GET /api/v1/me/publishable/gis-tools";
const stubbedRoutes = new Set([
  "POST /api/v1/submissions/sub-5/cancel",
  "POST /api/v1/submissions/sub-5/approve",
  "POST /api/v1/submissions/sub-5/reject",
  "POST /api/v1/packages/gis-tools/versions/1.2.0/unpublish",
  publishableRoute,
]);

function toRoute(request: Request) {
  return `${request.method} ${new URL(request.url).pathname}`;
}

function respondWithJson(body: unknown, status: number) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// The browser client is shared app wide, so only the fixture calls the theme specimens make are answered here.
export function makeThemeApiStub(
  outcome: Readonly<Ref<StubOutcome>>,
  delayMs: number = stubDelayMs,
): Middleware {
  return {
    async onRequest({ request }) {
      const route = toRoute(request);
      if (!stubbedRoutes.has(route)) return undefined;
      await wait(delayMs);
      if (outcome.value === "failure") {
        return respondWithJson(
          { statusCode: failureStatus, message: "Stubbed failure from the theme page", error: "Error" },
          failureStatus,
        );
      }
      if (route === publishableRoute) {
        return respondWithJson({ name: "available", version: "free" }, 200);
      }
      return respondWithJson({}, 200);
    },
  };
}
