import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.int.test.ts'],
    // Each test file opens its own SQLite file; keep them isolated.
    pool: 'forks',
  },
});
