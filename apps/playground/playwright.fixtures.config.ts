import { defineConfig } from '@playwright/test';

import base from './playwright.config';

// Writes the committed fixture media into packages/media; run it only with `pnpm fixtures:media`.
export default defineConfig({
  reporter: base.reporter,
  use: base.use,
  webServer: base.webServer,
  projects: [
    {
      name: 'media-generate',
      testDir: './tests/media',
      testMatch: 'generate.spec.ts',
      use: { channel: 'chrome' },
    },
  ],
});
