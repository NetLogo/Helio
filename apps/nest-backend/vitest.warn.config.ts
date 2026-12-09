import { defineConfig } from 'vitest/config';
import unitConfig from './vitest.config.ts';

// Warn-only tests pin values that stored data, queued jobs or external clients depend on.
// A failure is a prompt to plan a migration, so CI reports it without blocking.
export default defineConfig({
  test: {
    ...unitConfig.test,
    include: ['src/**/*.warn.spec.ts'],
    exclude: ['**/node_modules/**', '**/dist/**'],
  },
});
