import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';

import {
  colorAwayFromEdges,
  crossfadeColor,
  expectation,
  panZoomRegion,
  ringColor,
  same,
} from './oracle';
import type { ClipCase, Fit, Flaw, Rgb, ZoomFlaw } from './oracle';

// Reading the worker's capture and comparing it with the oracle's view of a frame.
export const TOLERANCE = 2;
export const CANVAS_WIDTH = 640;
export const MIN_SAMPLES = 1000;
export const MIN_FILL_EDGES = 4;
// A `fit` picture with bars has bars on two opposite sides, so two edge probes where a pure line exists.
export const MIN_FIT_EDGES = 2;
const SAMPLE_STEP = 3;

export interface Captured {
  width: number;
  height: number;
  pixels: Buffer;
}

/** What the oracle says a frame shows: a colour per pixel, the picture area, and output pixels per source pixel. */
export interface View {
  at: (x: number, y: number) => Rgb;
  // The picture's colour also outside the picture area; a region's edge blends with it.
  pictureAt: (x: number, y: number) => Rgb;
  rect: { left: number; top: number; width: number; height: number };
  scale: number;
  // For a view of two pictures: the colour where each is pure within its own margin.
  pure?: (x: number, y: number) => Rgb | undefined;
}

export interface FixtureCase {
  name: string;
  aspect: { w: number; h: number };
  background: Rgb;
}

// What the clip alone shows at `t`, with the oracle's deliberate flaws if given.
export const viewOf = (
  frame: { width: number; height: number },
  fixture: FixtureCase,
  clip: ClipCase,
  t: number,
  flaws: { geometry?: Flaw; zoom?: ZoomFlaw } = {},
): View =>
  expectation(
    frame,
    fixture.background,
    clip,
    ringColor(clip, t),
    flaws.geometry,
    panZoomRegion(clip, t, flaws.zoom),
  );

// A frame that mixes two pictures has no single picture edge, so only its grid samples are checked; each
// picture's own blend at its edges is skipped by its own margin, so a sharp picture is not hidden by a magnified one.
export const mixedView = (from: View, to: View, amount: number): View => ({
  at: (x, y) => crossfadeColor(from.at(x, y), to.at(x, y), amount),
  pictureAt: (x, y) => crossfadeColor(from.pictureAt(x, y), to.pictureAt(x, y), amount),
  rect: to.rect,
  scale: Math.max(from.scale, to.scale),
  pure: (x, y) => {
    const outgoing = colorAwayFromEdges(from.at, x, y, marginFor(from.scale));
    const incoming = colorAwayFromEdges(to.at, x, y, marginFor(to.scale));
    return outgoing === undefined || incoming === undefined
      ? undefined
      : crossfadeColor(outgoing, incoming, amount);
  },
});

export function pixelMismatch(
  frame: Captured,
  x: number,
  y: number,
  expected: Rgb,
  tolerance = TOLERANCE,
): string | undefined {
  const index = (y * frame.width + x) * 4;
  const got = [0, 1, 2, 3].map((offset) => frame.pixels[index + offset] ?? -1);
  const wanted = [...expected, 255];
  const off = got.some((value, channel) => Math.abs(value - (wanted[channel] ?? 0)) > tolerance);
  return off ? `(${x}, ${y}) is [${got.join(', ')}], expected [${wanted.join(', ')}]` : undefined;
}

export const colorAt = (frame: Captured, x: number, y: number): Rgb => {
  const index = (y * frame.width + x) * 4;
  return [frame.pixels[index] ?? -1, frame.pixels[index + 1] ?? -1, frame.pixels[index + 2] ?? -1];
};
const colorGap = (a: Rgb, b: Rgb): number =>
  Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);

// A linear blend spans one source pixel, so a sample this far from an edge is pure.
export const marginFor = (scale: number): number => Math.max(3, Math.ceil(scale / 2) + 1);

interface FillEdge {
  axis: 'x' | 'y';
  line: number;
  edge: number;
  near: Rgb;
  far: Rgb;
}

// Each colour boundary the crop leaves visible, once, along a row or column that is pure on both sides.
function fillEdges(
  at: (x: number, y: number) => Rgb,
  size: { width: number; height: number },
  margin: number,
): FillEdge[] {
  const found = new Map<string, FillEdge>();
  for (const axis of ['x', 'y'] as const) {
    const length = axis === 'x' ? size.width : size.height;
    const lines = axis === 'x' ? size.height : size.width;
    const along = (line: number, position: number) =>
      axis === 'x' ? at(position, line) : at(line, position);
    for (let line = margin; line < lines - margin; line += SAMPLE_STEP) {
      for (let edge = margin + 1; edge + margin < length; edge += 1) {
        const near = along(line, edge - 1);
        const far = along(line, edge);
        if (same(near, far)) continue;
        const pure = [-margin, 0, margin].every((offset) => {
          for (let position = edge - 1 - margin; position <= edge + margin; position += 1) {
            const wanted = position < edge ? near : far;
            if (!same(along(line + offset, position), wanted)) return false;
          }
          return true;
        });
        const key = `${axis} ${edge} ${near.join()} ${far.join()}`;
        if (pure && !found.has(key)) found.set(key, { axis, line, edge, near, far });
      }
    }
  }
  return [...found.values()];
}

// At the margin on each side the pure colours; between them the crossing, the first pixel nearer the
// far colour than the near one, within one pixel of where the formula puts the boundary.
export function fillEdgeCheck(
  frame: Captured,
  at: (x: number, y: number) => Rgb,
  margin: number,
): { edges: number; mismatches: string[] } {
  const mismatches: string[] = [];
  const edges = fillEdges(at, frame, margin);
  for (const { axis, line, edge, near, far } of edges) {
    const point = (position: number): [number, number] =>
      axis === 'x' ? [position, line] : [line, position];
    const first = edge - 1 - margin;
    const last = edge + margin;
    const label = `${axis} edge ${edge} along ${line}`;
    for (const [position, color] of [
      [first, near],
      [last, far],
    ] as const) {
      const text = pixelMismatch(frame, ...point(position), color);
      if (text !== undefined) mismatches.push(`${label}: ${text}`);
    }
    let crossing: number | undefined;
    for (let position = first; position <= last && crossing === undefined; position += 1) {
      const pixel = colorAt(frame, ...point(position));
      if (colorGap(pixel, far) < colorGap(pixel, near)) crossing = position;
    }
    if (crossing === undefined || Math.abs(crossing - edge) > 1) {
      mismatches.push(`${label}: crossing at ${crossing ?? 'none'}, expected ${edge} ± 1`);
    }
  }
  return { edges: edges.length, mismatches };
}

// Samples on a grid away from every expected edge, then the picture's edge pixels exactly, and for
// `fill` the crossing probes of every colour boundary the crop leaves visible; `mixed` stops at the grid.
export function checkView(
  frame: Captured,
  view: View,
  mode: Fit | 'mixed',
): { samples: number; edges: number; fitEdges: number; mismatches: string[] } {
  const { width, height } = frame;
  const { at, pictureAt, rect, scale, pure: pureSample } = view;
  const margin = marginFor(scale);
  const mismatches: string[] = [];
  const report = (text: string | undefined) => {
    if (text !== undefined && mismatches.length < 5) mismatches.push(text);
  };

  let samples = 0;
  for (let y = margin; y < height - margin; y += SAMPLE_STEP) {
    for (let x = margin; x < width - margin; x += SAMPLE_STEP) {
      const expected =
        pureSample === undefined ? colorAwayFromEdges(at, x, y, margin) : pureSample(x, y);
      if (expected === undefined) continue;
      samples += 1;
      report(pixelMismatch(frame, x, y, expected));
    }
  }

  let fitEdges = 0;
  if (mode === 'fit') {
    // A probe sits at the picture's edge on the line nearest the middle where the picture is pure along
    // it and for `margin` pixels beyond it; an edge with no such line gets no probe.
    const pureNear = (
      middle: number,
      length: number,
      colorOf: (position: number) => Rgb,
      beyond: (position: number, distance: number) => Rgb,
    ) => {
      const pure = (position: number) => {
        const color = colorOf(position);
        for (let distance = 1; distance <= margin; distance += 1) {
          if (!same(beyond(position, distance), color)) return false;
        }
        return (
          same(colorOf(Math.max(0, position - margin)), color) &&
          same(colorOf(Math.min(length - 1, position + margin)), color)
        );
      };
      for (let step = 0; step < length; step += 1) {
        for (const position of [middle + step, middle - step]) {
          if (position >= 0 && position < length && pure(position)) return position;
        }
      }
      return undefined;
    };
    const right = rect.left + rect.width;
    const bottom = rect.top + rect.height;
    const probes: [number, number][] = [];
    const midRow = Math.floor(height / 2);
    const midColumn = Math.floor(width / 2);
    if (rect.left > 0) {
      const y = pureNear(
        midRow,
        height,
        (row) => at(rect.left, row),
        (row, distance) => pictureAt(rect.left - distance, row),
      );
      if (y !== undefined) probes.push([rect.left - 1, y], [rect.left, y]);
    }
    if (right < width) {
      const y = pureNear(
        midRow,
        height,
        (row) => at(right - 1, row),
        (row, distance) => pictureAt(right - 1 + distance, row),
      );
      if (y !== undefined) probes.push([right - 1, y], [right, y]);
    }
    if (rect.top > 0) {
      const x = pureNear(
        midColumn,
        width,
        (column) => at(column, rect.top),
        (column, distance) => pictureAt(column, rect.top - distance),
      );
      if (x !== undefined) probes.push([x, rect.top - 1], [x, rect.top]);
    }
    if (bottom < height) {
      const x = pureNear(
        midColumn,
        width,
        (column) => at(column, bottom - 1),
        (column, distance) => pictureAt(column, bottom - 1 + distance),
      );
      if (x !== undefined) probes.push([x, bottom - 1], [x, bottom]);
    }
    for (const [x, y] of probes) report(pixelMismatch(frame, x, y, at(x, y)));
    fitEdges = probes.length / 2;
  }

  let edges = 0;
  if (mode === 'fill') {
    const result = fillEdgeCheck(frame, at, margin);
    edges = result.edges;
    result.mismatches.forEach(report);
  }
  return { samples, edges, fitEdges, mismatches };
}

export const canvasSizeOf = (aspect: { w: number; h: number }) => ({
  width: CANVAS_WIDTH,
  height: Math.round((CANVAS_WIDTH * aspect.h) / aspect.w),
});

const NAVIGATION_RETRIES = 2;
// A freshly launched browser under load can abort its first navigation; the next try succeeds.
const TRANSIENT_NAVIGATION_ERROR = /net::ERR_(ABORTED|CONNECTION_\w+)/;

/** Opens the playground, trying again when the browser aborts the navigation or the preview server drops it. */
export async function gotoWithRetry(page: Page, url = '/'): Promise<void> {
  for (let attempt = 0; ; attempt += 1) {
    try {
      await page.goto(url);
      return;
    } catch (error) {
      if (attempt >= NAVIGATION_RETRIES || !TRANSIENT_NAVIGATION_ERROR.test(String(error))) {
        throw error;
      }
      // Wait until the preview server answers again before the next try.
      await page.request.get(url, { timeout: 5_000 }).catch(() => undefined);
    }
  }
}

export async function openFixture(page: Page, fixture: string): Promise<void> {
  await gotoWithRetry(page, `/?fixture=${fixture}`);
  await expect(page.getByRole('status')).toHaveText('Last frame: t 0', { timeout: 30_000 });
}

// The pixels come back as base64: a plain array of a million numbers would be slow to serialise.
export async function capture(page: Page, t: number): Promise<Captured> {
  const { width, height, base64 } = await page.evaluate(async (time) => {
    const hook = (
      globalThis as unknown as {
        moviemakerPlayground?: {
          capture(t: number): Promise<{ width: number; height: number; pixels: ArrayBuffer }>;
        };
      }
    ).moviemakerPlayground;
    if (hook === undefined) throw new Error('the playground has no capture hook');
    const frame = await hook.capture(time);
    const bytes = new Uint8Array(frame.pixels);
    let binary = '';
    for (let offset = 0; offset < bytes.length; offset += 0x8000) {
      binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
    }
    return { width: frame.width, height: frame.height, base64: btoa(binary) };
  }, t);
  return { width, height, pixels: Buffer.from(base64, 'base64') };
}

export const engineDiagnostics = (page: Page) =>
  page.getByRole('list', { name: 'Engine diagnostics' });
