import { setup as nuxtSetup } from "@nuxt/test-utils/e2e";

export const E2E_HOST = process.env.E2E_HOST;

type SetupOptions = Parameters<typeof nuxtSetup>[0];

const SETUP_TIMEOUT = Number(process.env.E2E_SETUP_TIMEOUT ?? 300_000);

// The backend's ALLOWED_ORIGINS and the verification callbackURL expect the app on this port.
const SERVER_PORT = Number(process.env.E2E_SERVER_PORT ?? 3005);

// The Better Auth session cookie is scoped to localhost; @nuxt/test-utils binds 127.0.0.1, which drops it.
export const APP_ORIGIN = E2E_HOST ?? `http://localhost:${SERVER_PORT}`;

export function appUrl(path: string): string {
  return new URL(path, APP_ORIGIN).toString();
}

export async function e2eSetup(extra: SetupOptions = {}) {
  return nuxtSetup({
    browser: true,
    browserOptions: { type: "chromium" },
    setupTimeout: SETUP_TIMEOUT,
    ...(E2E_HOST ? { host: E2E_HOST } : { server: true, port: SERVER_PORT }),
    ...extra,
  });
}
