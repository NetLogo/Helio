export default defineNuxtConfig({
  extends: ["@repo/nuxt-core/nuxt.config.ts"],

  ssr: true,

  experimental: {
    pendingWhenIdle: true,
    purgeCachedData: false,
  },

  app: {
    rootId: "__nuxt",
  },

  runtimeConfig: {
    apiBase: "",
    public: {
      apiBase: process.env.NUXT_PUBLIC_API_BASE as string,
      authApiBase: process.env.NUXT_PUBLIC_AUTH_BASE as string,
      appUrl: process.env.NUXT_PUBLIC_APP_URL as string,
    },
  },

  // prettier-ignore
  modules: [
    "@nuxt/test-utils/module",
    "@nuxtjs/turnstile",
    "nuxt-security",
  ],

  turnstile: {
    siteKey: process.env.NUXT_PUBLIC_TURNSTILE_SITE_KEY,
  },

  ogImage: { enabled: false },

  sitemap: {
    exclude: [
      "/login",
      "/signup",
      "/reset-password",
      "/verify-email",
      "/submit",
      "/submissions",
      "/submissions/**",
      "/moderation",
      "/theme",
    ],
  },

  security: {
    enabled: false,
    headers: {
      crossOriginEmbedderPolicy: false,
    },
  },

  fonts: {
    families: [
      { name: "Epilogue", provider: "google", weights: [400, 500, 600, 700], global: true },
    ],
  },

  imports: {
    autoImport: true,
    dirs: ["composables/**", "features/**"],
  },

  hooks: {
    "components:dirs"(dirs) {
      for (const dir of dirs) {
        if (typeof dir === "string") continue;
        dir.ignore = [...(dir.ignore ?? []), "components/OgImage/*.satori.vue"];
      }
    },
    "pages:extend"(pages) {
      // In test mode (@nuxt/test-utils) Nuxt stops ignoring *.test/*.spec files,
      // so co-located tests under pages/ get scanned as routes and break the
      // production build. Drop them here regardless of mode.
      const isTestFile = (p: string) => /\.(test|spec)\.[cm]?[jt]sx?$/.test(p);
      for (let i = pages.length - 1; i >= 0; i--) {
        const page = pages[i];
        if (!page?.file) continue;
        if (isTestFile(page.file)) pages.splice(i, 1);
      }
    },
  },

  routeRules: {
    "/": { redirect: "/packages" },
    "/submit": { ssr: false },
    "/moderation": { ssr: false },
  },

  vite: {
    server: {
      hmr: false,
    },
  },

  content: {
    database: {
      type: "sqlite",
      // Not ":memory:". Nuxt Content rewrites that filename to `{ name: "memory" }`,
      // and db0's connectors only take their in-memory branch when the name is
      // still ":memory:", so it silently becomes a file at `./.data/memory.sqlite`.
      // Relative to the process CWD, which is a root-owned WORKDIR in the image
      // while the process runs unprivileged, so the mkdir fails and every content
      // query throws. Needs an absolute path that is writable both in the
      // container and on a dev machine running the e2e suite in server mode.
      filename: "/tmp/contents.sqlite",
    },
  },

  icon: {
    provider: "server",
    serverBundle: "local",
  },

  components: [
    {
      path: "~/components",
      pattern: "**/*.vue",
      ignore: ["**/examples/*.vue", "**/tests/*.vue"],
      pathPrefix: false,
      watch: true,
    },
  ],

  linkChecker: { enabled: false },

  nitro: {
    static: false,
    serveStatic: true,
    prerender: {
      crawlLinks: false,
      routes: [],
    },
    // Nitro's esbuild defaults to es2019, which rejects top-level await.
    // Prod builds externalize those chunks so it never bites, but test-mode
    // (@nuxt/test-utils) inlines them into the server bundle. Our runtime is
    // Node 24, so es2022 is safe and supports TLA.
    esbuild: {
      options: {
        target: "es2022",
      },
    },
  },

  sourcemap: {
    server: true,
    client: false,
  },
});
