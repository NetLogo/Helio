export default {
  paths: ['tests/e2e/**/*.feature'],
  import: ['tests/helpers/hooks.ts', 'tests/e2e/**/*.steps.ts'],
  format: ['progress', 'summary'],
};
