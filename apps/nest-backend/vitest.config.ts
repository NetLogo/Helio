import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    include: ['src/**/*.spec.ts'],
    exclude: ['**/node_modules/**', '**/dist/**', '**/*.warn.spec.ts'],
    alias: {
      '#src/': new URL('./src/', import.meta.url).pathname,
    },
  },
});
