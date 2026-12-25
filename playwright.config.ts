import { defineConfig } from '@playwright/test';

// its own port, so it never meets the dev server
const PORT = 8092;

export default defineConfig({
  testDir: 'tests/browser',
  use: { baseURL: `http://localhost:${PORT}`, viewport: { width: 1280, height: 720 } },
  webServer: { command: `npx vite build && npx vite preview --port ${PORT} --strictPort`, port: PORT, timeout: 240_000 },
});
