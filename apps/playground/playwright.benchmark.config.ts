import { defineConfig } from '@playwright/test';

import base from './playwright.config';

// Not part of the gate: run it only with `pnpm benchmark:media`, headed, in Google Chrome.
process.env['MOVIEMAKER_DECODE_BENCHMARK'] = '1';

export default defineConfig({
  reporter: base.reporter,
  workers: 1,
  use: { ...base.use, channel: 'chrome', headless: false },
  webServer: base.webServer,
  projects: [
    {
      name: 'media-benchmark',
      testDir: './tests/media',
      testMatch: 'decode-benchmark.spec.ts',
    },
  ],
});
