import { test } from '@playwright/test';

import { checkFixture } from './golden';
import { GOLDEN_CASES } from './golden-cases';

for (const { fixture, times } of GOLDEN_CASES) {
  test(`${fixture}: ${times.length} frame(s) match their references`, async ({ page }) => {
    test.setTimeout(120_000);
    await checkFixture(page, fixture, times);
  });
}
