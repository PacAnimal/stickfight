import { defineConfig } from 'vitest/config';

export default defineConfig({ test: { include: ['tests/sim/**/*.test.ts'],
  // simulated seconds, not real ones, so only a guard against hanging
  testTimeout: 120_000,
} });
