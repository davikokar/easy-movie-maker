import { defineConfig } from '@playwright/test';

// The spec runs the built playground through `vite preview`, so it checks what ships.
// Install Chromium from the root: `pnpm --filter @moviemaker/playground exec playwright install chromium`.
const PORT = 4173;
const ORIGIN = `http://127.0.0.1:${PORT}`;

export default defineConfig({
  testDir: './tests/golden',
  reporter: 'list',
  use: { baseURL: ORIGIN },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
  webServer: {
    command: `pnpm exec vite build && pnpm exec vite preview --host 127.0.0.1 --port ${PORT} --strictPort`,
    url: ORIGIN,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
