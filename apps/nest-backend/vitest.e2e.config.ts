import { defineConfig } from 'vitest/config';
import integrationConfig from './vitest.integration.config.ts';

export default defineConfig({
  test: {
    ...integrationConfig.test,
    include: ['tests/e2e/**/*.test.ts'],
    // Awilix loads repositories through Node. Share their transaction context with the server.
    server: { deps: { external: [/\/src\/server\/index\.ts$/] } },
  },
});
