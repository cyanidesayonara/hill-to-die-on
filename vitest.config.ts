import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Whole matches are played here, dozens to a test.
  test: {
    include: ['test/*.test.ts'],
    testTimeout: 60_000,
    // Let Node load the files itself. Vitest's own loader wraps every tuning
    // number in a lookup, and matches took three times as long.
    experimental: { viteModuleRunner: false },
  },
});
