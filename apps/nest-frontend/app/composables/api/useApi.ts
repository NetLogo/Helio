import createClient, { type Client, type Middleware } from "openapi-fetch";
import type { NuxtApp } from "#app";
import type { paths } from "~~/shared/types/api";
import httpStatus from "~/data/http-status.json";
import { redirectExpiredSession } from "~/utils/auth";

let browserClient: Client<paths> | null = null;

function expireSessionOnUnauthorized(nuxtApp: NuxtApp): Middleware {
  return {
    async onResponse({ response }) {
      if (response.status !== httpStatus.unauthorized) return;
      const next = nuxtApp.$router.currentRoute.value.fullPath;
      await nuxtApp.runWithContext(() => redirectExpiredSession(next));
    },
  };
}

function createApiClient(baseUrl: string, headers?: Record<string, string>): Client<paths> {
  const client = createClient<paths>({ baseUrl, credentials: "include", headers });
  client.use(expireSessionOnUnauthorized(useNuxtApp()));
  return client;
}

export function initApi(baseUrl: string) {
  if (import.meta.server) return;
  browserClient = createApiClient(baseUrl);
}

function makeServerClient(baseUrl: string): Client<paths> {
  const cookie = useRequestHeaders(["cookie"]).cookie;
  return createApiClient(baseUrl, cookie ? { cookie } : undefined);
}

export function useApi(): Client<paths> {
  if (import.meta.server) {
    const config = useRuntimeConfig();
    return makeServerClient(config.apiBase || config.public.apiBase);
  }
  if (!browserClient) {
    throw new Error("API client not initialized. Ensure the api plugin has loaded.");
  }
  return browserClient;
}
