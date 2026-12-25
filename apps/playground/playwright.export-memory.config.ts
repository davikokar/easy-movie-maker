import { defineConfig } from '@playwright/test';

import base from './playwright.config';

// Not part of the gate: run it only with `pnpm measure:export`, headed, in Google Chrome, on Windows.
export default defineConfig({
  reporter: base.reporter,
  workers: 1,
  use: { ...base.use, channel: 'chrome', headless: false },
  webServer: base.webServer,
  projects: [{ name: 'export-memory', testDir: './tests/export-memory' }],
});
