import fs from 'node:fs';
import path from 'node:path';

import { test } from '@playwright/test';
import type { Page } from '@playwright/test';

import { capture, openFixture } from './browser';
import { decodePng, encodePng } from './png';
import type { Rgba } from './png';

export interface Tolerance {
  // A pixel differs when any of its four channels differs by more than this.
  channelThreshold: number;
  // The most pixels that may differ, as a share of all of them.
  maxShare: number;
}

// Provisional until calibrated on two hardware GPUs (Phase 2 Q2.11, Q2.27).
export const PROVISIONAL_TOLERANCE: Tolerance = { channelThreshold: 2, maxShare: 0.001 };

export const REFERENCES_DIR = path.join(import.meta.dirname, 'references');

export interface Comparison {
  maxDifference: number;
  differingPixels: number;
  differingShare: number;
  // How many pixels have each largest channel difference, 0 to 255.
  histogram: number[];
  passes: boolean;
}

export const maxDifferingPixels = (pixelCount: number, maxShare: number): number =>
  Math.floor(pixelCount * maxShare);

export function compareFrames(
  actual: Rgba,
  expected: Rgba,
  tolerance: Tolerance = PROVISIONAL_TOLERANCE,
): Comparison {
  if (actual.width !== expected.width || actual.height !== expected.height) {
    throw new RangeError(
      `frame sizes differ: ${actual.width} x ${actual.height} against ${expected.width} x ${expected.height}`,
    );
  }
  const pixelCount = actual.width * actual.height;
  if (pixelCount === 0) {
    throw new RangeError(`frames of ${actual.width} x ${actual.height} have no pixels to compare`);
  }
  for (const [label, frame] of [
    ['actual', actual],
    ['expected', expected],
  ] as const) {
    if (frame.pixels.length !== pixelCount * 4) {
      throw new RangeError(
        `the ${label} frame has ${frame.pixels.length} bytes, not ${actual.width} x ${actual.height} x 4`,
      );
    }
  }
  const histogram = new Array<number>(256).fill(0);
  let maxDifference = 0;
  let differingPixels = 0;
  for (let pixel = 0; pixel < pixelCount; pixel += 1) {
    let largest = 0;
    for (let channel = 0; channel < 4; channel += 1) {
      const index = pixel * 4 + channel;
      largest = Math.max(
        largest,
        Math.abs((actual.pixels[index] ?? 0) - (expected.pixels[index] ?? 0)),
      );
    }
    histogram[largest] = (histogram[largest] ?? 0) + 1;
    maxDifference = Math.max(maxDifference, largest);
    if (largest > tolerance.channelThreshold) differingPixels += 1;
  }
  const limit = maxDifferingPixels(pixelCount, tolerance.maxShare);
  return {
    maxDifference,
    differingPixels,
    differingShare: differingPixels / pixelCount,
    histogram,
    passes: !(differingPixels > limit),
  };
}

// Differing pixels red, the rest the expected picture's luminance at a quarter.
export function diffImage(actual: Rgba, expected: Rgba, channelThreshold: number): Rgba {
  const pixels = new Uint8Array(expected.pixels.length);
  for (let index = 0; index < pixels.length; index += 4) {
    let largest = 0;
    for (let channel = 0; channel < 4; channel += 1) {
      largest = Math.max(
        largest,
        Math.abs((actual.pixels[index + channel] ?? 0) - (expected.pixels[index + channel] ?? 0)),
      );
    }
    if (largest > channelThreshold) {
      pixels.set([255, 0, 0, 255], index);
    } else {
      const luminance =
        0.2126 * (expected.pixels[index] ?? 0) +
        0.7152 * (expected.pixels[index + 1] ?? 0) +
        0.0722 * (expected.pixels[index + 2] ?? 0);
      const grey = Math.round(luminance / 4);
      pixels.set([grey, grey, grey, 255], index);
    }
  }
  return { width: expected.width, height: expected.height, pixels };
}

// References come from headless software GL; hardware GPUs only compare.
export const mayWriteReferences = (renderer: string): boolean => renderer.includes('SwiftShader');

export const caseName = (fixture: string, time: number): string => `${fixture}-t${time}`;
export const referencePath = (name: string): string => path.join(REFERENCES_DIR, `${name}.png`);

export type UpdateMode = 'none' | 'default' | 'missing' | 'changed' | 'all';

export interface CaseStats {
  name: string;
  width: number;
  height: number;
  maxDifference: number;
  differingPixels: number;
  differingShare: number;
  histogram: number[];
}

export interface CaseDecision {
  stats: CaseStats | undefined;
  failure: string | undefined;
  // The reference file is to be (over)written with the actual frame.
  write: boolean;
  // Images to attach to a failure; the diff exists when the sizes match.
  images: { actual: Rgba; expected: Rgba; diff: Rgba | undefined } | undefined;
}

const percent = (share: number): string => `${(share * 100).toFixed(4)} %`;

export function decideCase(input: {
  name: string;
  actual: Rgba;
  reference: Rgba | undefined;
  renderer: string;
  mode: UpdateMode;
  tolerance?: Tolerance;
}): CaseDecision {
  const { name, actual, reference, renderer, mode, tolerance = PROVISIONAL_TOLERANCE } = input;
  const writing = mode === 'missing' || mode === 'changed' || mode === 'all';
  const fail = (failure: string, images?: CaseDecision['images'], stats?: CaseStats) => ({
    stats,
    failure,
    write: false,
    images,
  });

  if (writing && !mayWriteReferences(renderer)) {
    return fail(
      `${name}: references come from headless software GL; this renderer is "${renderer}", so nothing was written`,
    );
  }
  if (reference === undefined) {
    if (writing) return { stats: undefined, failure: undefined, write: true, images: undefined };
    return fail(
      `${name}: no reference ${path.basename(referencePath(name))}; create it with pnpm test:golden:update`,
    );
  }
  if (actual.width !== reference.width || actual.height !== reference.height) {
    const text = `${name}: the capture is ${actual.width} x ${actual.height}, the reference ${reference.width} x ${reference.height}`;
    if (mode === 'changed' || mode === 'all') {
      return { stats: undefined, failure: undefined, write: true, images: undefined };
    }
    return fail(text, { actual, expected: reference, diff: undefined });
  }

  const comparison = compareFrames(actual, reference, tolerance);
  const stats: CaseStats = {
    name,
    width: actual.width,
    height: actual.height,
    maxDifference: comparison.maxDifference,
    differingPixels: comparison.differingPixels,
    differingShare: comparison.differingShare,
    histogram: comparison.histogram,
  };
  const differsAtAll = comparison.maxDifference > 0;
  if ((mode === 'changed' && !comparison.passes) || (mode === 'all' && differsAtAll)) {
    return { stats, failure: undefined, write: true, images: undefined };
  }
  if (comparison.passes) return { stats, failure: undefined, write: false, images: undefined };
  const limit = maxDifferingPixels(actual.width * actual.height, tolerance.maxShare);
  return fail(
    `${name}: ${renderer}: largest channel difference ${comparison.maxDifference}; ` +
      `${comparison.differingPixels} pixels (${percent(comparison.differingShare)}) differ by more than ` +
      `${tolerance.channelThreshold}, the limit is ${limit} pixels (${percent(tolerance.maxShare)})`,
    {
      actual,
      expected: reference,
      diff: diffImage(actual, reference, tolerance.channelThreshold),
    },
    stats,
  );
}

async function rendererOf(page: Page): Promise<string> {
  const line = await page.getByText(/^Renderer: /).textContent();
  return (line ?? '').replace(/^Renderer: /, '');
}

function readReference(name: string): Rgba | undefined {
  const file = referencePath(name);
  if (!fs.existsSync(file)) return undefined;
  return decodePng(fs.readFileSync(file), file);
}

// Captures each time of a fixture, compares it with its reference file, and reports every failing case at once.
export async function checkFixture(
  page: Page,
  fixture: string,
  times: readonly number[],
): Promise<void> {
  const info = test.info();
  const mode = info.config.updateSnapshots;
  await openFixture(page, fixture);
  const renderer = await rendererOf(page);

  const failures: string[] = [];
  const stats: CaseStats[] = [];
  for (const time of times) {
    const name = caseName(fixture, time);
    const actual = await capture(page, time);
    let decision: CaseDecision;
    try {
      decision = decideCase({ name, actual, reference: readReference(name), renderer, mode });
    } catch (error) {
      failures.push(`${name}: ${error instanceof Error ? error.message : String(error)}`);
      continue;
    }
    if (decision.stats !== undefined) stats.push(decision.stats);
    if (decision.write) {
      fs.mkdirSync(REFERENCES_DIR, { recursive: true });
      fs.writeFileSync(referencePath(name), encodePng(actual));
      console.log(`wrote ${path.relative(process.cwd(), referencePath(name))}`);
    }
    if (decision.failure === undefined) continue;
    failures.push(decision.failure);
    for (const [label, image] of Object.entries(decision.images ?? {})) {
      if (image === undefined) continue;
      const file = info.outputPath(`${name}-${label}.png`);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, encodePng(image));
      await info.attach(`${name}-${label}`, { path: file, contentType: 'image/png' });
    }
  }

  // Written before asserting, so a failing run still reports.
  const statsDir = path.join(info.project.outputDir, 'golden-stats');
  fs.mkdirSync(statsDir, { recursive: true });
  fs.writeFileSync(
    path.join(statsDir, `${fixture}.json`),
    JSON.stringify({ renderer, tolerance: PROVISIONAL_TOLERANCE, cases: stats }, null, 2),
  );
  if (failures.length > 0) throw new Error(failures.join('\n'));
}
