import { defineConfig } from 'vitest/config';

export default defineConfig({ test: { include: ['tests/sim/**/*.test.ts'], setupFiles: 'src/sim/maths.ts',
  // simulated seconds, not real ones, so only a guard against hanging
  testTimeout: 300_000,
} });
