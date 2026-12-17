import type { User as _User } from "better-auth";
import { adminClient, inferAdditionalFields } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/vue";
import type { UseFetchOptions } from "#app";

const userAdditionalFields = {
  user: {
    systemRole: {
      type: "string",
      input: false,
    },
  },
} as const;

export type User = _User & InferUserAdditionalFields<(typeof userAdditionalFields)["user"]>;
async function fetchInternalSession(...args: Parameters<typeof $fetch>) {
  try {
    return await $fetch(...args);
  } catch (error) {
    const statusCode =
      error instanceof Error && "statusCode" in error && typeof error.statusCode === "number"
        ? error.statusCode
        : 502;
    throw createError({ statusCode, statusMessage: "Session request failed" });
  }
}

export default defineNuxtPlugin({
  name: "auth",
  enforce: "pre",
  async setup(nuxtApp) {
    const headers = useRequestHeaders(["cookie"]);
    const config = useRuntimeConfig();
    const internalBase = import.meta.server && config.apiBase;

    const authClient = createAuthClient({
      baseURL: internalBase ? new URL("/api/auth", internalBase).href : config.public.authApiBase,
      fetchOptions: {
        credentials: "include",
        headers,
      },
      plugins: [adminClient(), inferAdditionalFields(userAdditionalFields)],
    });

    const useFetchHeaders = new Proxy(useFetch, {
      apply(target, thisArg, argArray) {
        const [input, options] = argArray as [
          Parameters<typeof useFetch>[0],
          UseFetchOptions<unknown>?,
        ];

        const mergedOptions = {
          ...options,
          // Server and browser URLs can differ, so hydration needs a shared session key.
          key: "auth-session",
          ...(internalBase && { $fetch: fetchInternalSession }),
          headers: {
            ...(options?.headers ?? {}),
            ...headers,
          },
          credentials: "include",
        };

        return Reflect.apply(target, thisArg, [input, mergedOptions]);
      },
    });

    // Annotated to break a type cycle: nuxtApp's type includes this plugin's provided $auth.
    const session: Awaited<ReturnType<typeof authClient.useSession<typeof useFetchHeaders>>> =
      await nuxtApp.runWithContext(() => authClient.useSession(useFetchHeaders));

    return {
      provide: {
        auth: {
          client: authClient,
          session,
        },
      },
    };
  },
});

type InferUserAdditionalFields<T> = T extends {
  [K in keyof T]: infer Field;
}
  ? {
      [K in keyof T]: Field extends { type: "string" }
        ? string | null
        : Field extends { type: "boolean" }
          ? boolean
          : Field extends { type: "date" }
            ? Date | null
            : Field extends { type: "json" }
              ? ReturnType<typeof JSON.parse> | null
              : never;
    }
  : never;
