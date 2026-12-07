import { defineConfig } from '@playwright/test';

// The specs run the built playground through `vite preview`, so they check what ships.
// Install the browsers from the root: `pnpm --filter @moviemaker/playground exec playwright install chromium chrome`.
const PORT = 4173;
const ORIGIN = `http://127.0.0.1:${PORT}`;

export default defineConfig({
  reporter: 'list',
  use: { baseURL: ORIGIN },
  projects: [
    { name: 'chromium', testDir: './tests/golden', use: { browserName: 'chromium' } },
    { name: 'platform', testDir: './tests/platform', use: { browserName: 'chromium' } },
    // Google Chrome, not the bundled Chromium: it decodes H.264 and AAC.
    {
      name: 'media',
      testDir: './tests/media',
      testIgnore: 'generate.spec.ts',
      use: { channel: 'chrome' },
    },
    // Writes the committed fixture media; Chrome only, and never part of test:golden.
    {
      name: 'media-generate',
      testDir: './tests/media',
      testMatch: 'generate.spec.ts',
      use: { channel: 'chrome' },
    },
  ],
  webServer: {
    command: `pnpm exec vite build && pnpm exec vite preview --host 127.0.0.1 --port ${PORT} --strictPort`,
    url: ORIGIN,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
