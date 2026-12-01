import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

// A smoke check of the path of a frame, not a golden frame: reference images are stage 2.5's.
const TOLERANCE = 2;

async function openFixture(page: Page, fixture: string): Promise<void> {
  await page.goto(`/?fixture=${fixture}`);
  await expect(page.getByRole('status')).toHaveText('Last frame: t 0', { timeout: 30_000 });
}

// Decodes the screenshot in the page and returns the largest distance of any channel from `expected`.
async function largestDeviation(page: Page, expected: number): Promise<number> {
  const png = await page.locator('canvas').screenshot();
  return page.evaluate(
    async ({ base64, expectedValue }) => {
      const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
      const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
      const scratch = new OffscreenCanvas(bitmap.width, bitmap.height);
      const context = scratch.getContext('2d');
      if (context === null) throw new Error('no 2D context for the scratch canvas');
      context.drawImage(bitmap, 0, 0);
      const { data } = context.getImageData(0, 0, bitmap.width, bitmap.height);
      let largest = 0;
      // The outer ring is skipped: a fractional layout position can add a row of page background.
      for (let y = 1; y < bitmap.height - 1; y += 1) {
        for (let x = 1; x < bitmap.width - 1; x += 1) {
          for (let channel = 0; channel < 4; channel += 1) {
            const wanted = channel === 3 ? 255 : expectedValue; // the canvas is opaque
            const value = data[(y * bitmap.width + x) * 4 + channel] ?? 0;
            largest = Math.max(largest, Math.abs(value - wanted));
          }
        }
      }
      return largest;
    },
    { base64: png.toString('base64'), expectedValue: expected },
  );
}

const engineDiagnostics = (page: Page) => page.getByRole('list', { name: 'Engine diagnostics' });

for (const [fixture, background, expected] of [
  ['black-16x9', 'black', 0],
  ['white-4x3', 'white', 255],
] as const) {
  test(`the worker draws the ${background} background of ${fixture}`, async ({ page }) => {
    await openFixture(page, fixture);

    const renderer = await page.getByText(/^Renderer: /).textContent();
    console.log(`${fixture}: ${renderer}`);

    // The canvas control was transferred, so only the worker can draw on it.
    const contextError = await page.evaluate(() => {
      try {
        document.querySelector('canvas')?.getContext('2d');
        return 'none';
      } catch (error) {
        return error instanceof Error ? error.name : 'unknown';
      }
    });
    expect(contextError).toBe('InvalidStateError');

    expect(await largestDeviation(page, expected)).toBeLessThanOrEqual(TOLERANCE);
    await expect(engineDiagnostics(page).getByRole('listitem')).toHaveCount(0);
  });
}

test('a lost WebGL context is reported and recovered on the next render', async ({ page }) => {
  await openFixture(page, 'missing-photos');
  await expect(page.getByRole('list', { name: 'Plan diagnostics' })).toContainText('missing-asset');

  await page.getByRole('button', { name: 'Simulate context loss' }).click();
  await expect(engineDiagnostics(page)).toContainText('context-lost');

  await expect(async () => {
    await page.getByRole('button', { name: 'Render again' }).click();
    await expect(engineDiagnostics(page)).toContainText('context-restored', { timeout: 500 });
  }).toPass({ timeout: 30_000 });

  expect(await largestDeviation(page, 0)).toBeLessThanOrEqual(TOLERANCE);
  await expect(engineDiagnostics(page)).not.toContainText('render-failed');
});
