import { defineConfig } from 'vitest/config';
import unitConfig from './vitest.config.ts';

export default defineConfig({
  test: {
    ...unitConfig.test,
    include: ['src/**/*.integration.test.ts', 'tests/integration/**/*.test.ts'],
    testTimeout: 60_000,
  },
});
