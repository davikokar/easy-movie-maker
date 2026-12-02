import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

import {
  MIN_SAMPLES,
  TOLERANCE,
  capture,
  colorAt,
  engineDiagnostics,
  openFixture,
} from './browser';
import type { Captured } from './browser';

// A smoke check of the path of a frame, not a golden frame: reference images are stage 2.5's.

// The presented canvas as the page shows it, decoded in the page to RGBA.
async function screenshotOf(page: Page): Promise<Captured> {
  const png = await page.locator('canvas').screenshot();
  const { width, height, base64 } = await page.evaluate(async (encoded) => {
    const bytes = Uint8Array.from(atob(encoded), (char) => char.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
    const scratch = new OffscreenCanvas(bitmap.width, bitmap.height);
    const context = scratch.getContext('2d');
    if (context === null) throw new Error('no 2D context for the scratch canvas');
    context.drawImage(bitmap, 0, 0);
    const { data } = context.getImageData(0, 0, bitmap.width, bitmap.height);
    let binary = '';
    for (let offset = 0; offset < data.length; offset += 0x8000) {
      binary += String.fromCharCode(...data.subarray(offset, offset + 0x8000));
    }
    return { width: bitmap.width, height: bitmap.height, base64: btoa(binary) };
  }, png.toString('base64'));
  return { width, height, pixels: Buffer.from(base64, 'base64') };
}

// RGB only: a screenshot is opaque whatever the canvas holds, so alpha is checked on captures.
// The outer ring is skipped: a fractional layout position can add a row of page background.
function largestRgbDeviation(shot: Captured, expected: number): number {
  let largest = 0;
  for (let y = 1; y < shot.height - 1; y += 1) {
    for (let x = 1; x < shot.width - 1; x += 1) {
      for (const value of colorAt(shot, x, y))
        largest = Math.max(largest, Math.abs(value - expected));
    }
  }
  return largest;
}

// Pixels that are not within TOLERANCE of `value` in RGB, or not opaque.
function pixelsOffBackground(frame: Captured, value: number): number {
  let off = 0;
  for (let index = 0; index < frame.pixels.length; index += 4) {
    const color = [0, 1, 2].map((channel) => frame.pixels[index + channel] ?? -1);
    const opaque = frame.pixels[index + 3] === 255;
    if (!opaque || color.some((channel) => Math.abs(channel - value) > TOLERANCE)) off += 1;
  }
  return off;
}

// Pixels that are more than TOLERANCE away from black in some channel and from white in some channel.
function colourfulShare(frame: Captured): number {
  let colourful = 0;
  for (let index = 0; index < frame.pixels.length; index += 4) {
    const color = [0, 1, 2].map((channel) => frame.pixels[index + channel] ?? -1);
    const awayFromBlack = color.some((channel) => channel > TOLERANCE);
    const awayFromWhite = color.some((channel) => channel < 255 - TOLERANCE);
    if (awayFromBlack && awayFromWhite) colourful += 1;
  }
  return colourful / (frame.width * frame.height);
}

// Where the capture is one colour for 3 pixels around, the screenshot shows that colour.
function presentedMismatches(shot: Captured, frame: Captured) {
  const mismatches: string[] = [];
  const scaleX = shot.width / frame.width;
  const scaleY = shot.height / frame.height;
  let samples = 0;
  for (let y = 3; y < frame.height - 3; y += 3) {
    for (let x = 3; x < frame.width - 3; x += 3) {
      const centre = colorAt(frame, x, y);
      const uniform = [-3, 0, 3].every((dx) =>
        [-3, 0, 3].every((dy) =>
          colorAt(frame, x + dx, y + dy).every((value, channel) => value === centre[channel]),
        ),
      );
      if (!uniform) continue;
      samples += 1;
      const got = colorAt(shot, Math.round(x * scaleX), Math.round(y * scaleY));
      if (got.some((value, channel) => Math.abs(value - (centre[channel] ?? 0)) > TOLERANCE)) {
        if (mismatches.length < 5) {
          mismatches.push(
            `(${x}, ${y}) shows [${got.join(', ')}], the capture [${centre.join(', ')}]`,
          );
        }
      }
    }
  }
  return { samples, mismatches };
}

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

    expect(largestRgbDeviation(await screenshotOf(page), expected)).toBeLessThanOrEqual(TOLERANCE);
    // A screenshot of black cannot tell a drawn canvas from an undrawn one; the capture can.
    expect(pixelsOffBackground(await capture(page, 0), expected), 'pixels off the background').toBe(
      0,
    );
    await expect(engineDiagnostics(page).getByRole('listitem')).toHaveCount(0);
  });
}

test('a lost WebGL context is reported and recovered on the next render', async ({ page }) => {
  await openFixture(page, 'fit-16x9');
  const before = await capture(page, 0);
  expect(colourfulShare(before), 'the frame at 0 is mostly picture').toBeGreaterThan(0.1);

  await page.getByRole('button', { name: 'Simulate context loss' }).click();
  await expect(engineDiagnostics(page)).toContainText('context-lost');

  await expect(async () => {
    await page.getByRole('button', { name: 'Render again' }).click();
    await expect(engineDiagnostics(page)).toContainText('context-restored', { timeout: 500 });
  }).toPass({ timeout: 30_000 });

  // The screenshot comes first: a capture draws and presents the frame itself.
  const presented = await screenshotOf(page);
  const after = await capture(page, 0);

  expect(after.pixels.equals(before.pixels), 'the same bytes after the restoration').toBe(true);
  const { samples, mismatches } = presentedMismatches(presented, after);
  expect(mismatches, 'the presented canvas shows the captured frame').toEqual([]);
  expect(samples, 'samples compared').toBeGreaterThan(MIN_SAMPLES);
  await expect(engineDiagnostics(page)).not.toContainText('render-failed');
});
