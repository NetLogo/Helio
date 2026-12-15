import { fileURLToPath } from "node:url";
import { defineVitestProject } from "@nuxt/test-utils/config";
import { defineConfig } from "vitest/config";

const nuxtEnvironmentOptions = {
  nuxt: {
    dotenv: {
      fileName: ".env",
    },
  },
} as const;

export default defineConfig({
  test: {
    projects: [
      {
        resolve: {
          alias: [
            { find: "~~", replacement: fileURLToPath(new URL(".", import.meta.url)) },
            { find: "~", replacement: fileURLToPath(new URL("./app", import.meta.url)) },
            {
              find: /^@repo\/utils\/(.*)$/,
              replacement: fileURLToPath(
                new URL("../../packages/utils/dist/$1.js", import.meta.url),
              ),
            },
          ],
        },
        test: {
          name: "unit",
          include: ["app/**/*.{test,spec}.ts", "!app/components/**/*"],
          environment: "node",
        },
      },
      await defineVitestProject({
        test: {
          name: "components",
          setupFiles: ["./tests/setup/icons.ts"],
          include: ["app/components/**/*.{test,spec}.ts"],
          environment: "nuxt",
          environmentOptions: {
            ...nuxtEnvironmentOptions,
          },
          pool: "forks",
          maxWorkers: 1,
          hookTimeout: 30_000,
          testTimeout: 30_000,
        },
      }),
      await defineVitestProject({
        define: { "import.meta.dev": true },
        test: {
          name: "nuxt",
          setupFiles: ["./tests/setup/icons.ts"],
          include: ["tests/nuxt/**/*.{test,spec}.ts"],
          environment: "nuxt",
          environmentOptions: {
            ...nuxtEnvironmentOptions,
          },
          pool: "forks",
          maxWorkers: 1,
          hookTimeout: 30_000,
          testTimeout: 30_000,
        },
      }),
      await defineVitestProject({
        test: {
          name: "e2e",
          include: ["tests/e2e/**/*.{test,spec}.ts"],
          environment: "nuxt",
          environmentOptions: {
            ...nuxtEnvironmentOptions,
          },
          testTimeout: 120_000,
          hookTimeout: 60_000,
          pool: "forks",
          maxWorkers: 1,
        },
      }),
    ],
  },
});
