import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

import { BLACK, MAGENTA, WHITE, colorAwayFromEdges, expectation, ringColor, same } from './oracle';
import type { ClipCase, Fit, Flaw, Rgb } from './oracle';

// Pixels are read exactly through the worker's capture message; the oracle is in `oracle.ts`.
const TOLERANCE = 2;
const CANVAS_WIDTH = 640;
const SAMPLE_STEP = 3;
const MIN_SAMPLES = 1000;
const MIN_FILL_EDGES = 4;

interface FixtureCase {
  name: string;
  aspect: { w: number; h: number };
  background: Rgb;
  clips: ClipCase[];
}

const placed = (clips: Omit<ClipCase, 'start'>[]): ClipCase[] => {
  let start = 0;
  return clips.map((clip) => {
    const result = { ...clip, start };
    start += clip.duration;
    return result;
  });
};

const photoClip = (source: 'landscape' | 'portrait', rotation: number, fit: Fit) => ({
  source,
  sourceRotation: 0,
  rotation,
  fit,
  duration: 1_000_000,
  speed: 1,
  sourceIn: 0,
});

const videoClip = (sourceRotation: number, rotation: number, index: number, speed: number) => ({
  source: 'video' as const,
  sourceRotation,
  rotation,
  fit: 'fit' as const,
  duration: 2_000_000,
  speed,
  sourceIn: 20_000 + 400_000 * index,
});

// Landscape then portrait at 0, 90, 180, and 270; the last clip has the other fit.
const rotationClips = (fit: Fit): ClipCase[] =>
  placed(
    [0, 1].flatMap((group) =>
      [0, 90, 180, 270].map((rotation, index) =>
        photoClip(
          group === 0 ? 'landscape' : 'portrait',
          rotation,
          group === 1 && index === 3 ? (fit === 'fit' ? 'fill' : 'fit') : fit,
        ),
      ),
    ),
  );

const FIXTURES: FixtureCase[] = [
  { name: 'fit-16x9', aspect: { w: 16, h: 9 }, background: BLACK, clips: rotationClips('fit') },
  { name: 'fit-4x3', aspect: { w: 4, h: 3 }, background: BLACK, clips: rotationClips('fit') },
  { name: 'fill-16x9', aspect: { w: 16, h: 9 }, background: BLACK, clips: rotationClips('fill') },
  { name: 'fill-4x3', aspect: { w: 4, h: 3 }, background: BLACK, clips: rotationClips('fill') },
  {
    name: 'fit-16x9-white',
    aspect: { w: 16, h: 9 },
    background: WHITE,
    clips: placed([photoClip('landscape', 0, 'fit'), photoClip('portrait', 0, 'fit')]),
  },
  {
    name: 'video-rotations',
    aspect: { w: 16, h: 9 },
    background: BLACK,
    clips: placed([
      videoClip(0, 0, 0, 1),
      videoClip(90, 0, 1, 1),
      videoClip(180, 0, 2, 1),
      videoClip(270, 0, 3, 1),
      videoClip(90, 90, 4, 1),
      videoClip(90, 270, 5, 2),
    ]),
  },
];

interface Captured {
  width: number;
  height: number;
  pixels: Buffer;
}

function pixelMismatch(frame: Captured, x: number, y: number, expected: Rgb): string | undefined {
  const index = (y * frame.width + x) * 4;
  const got = [0, 1, 2, 3].map((offset) => frame.pixels[index + offset] ?? -1);
  const wanted = [...expected, 255];
  const off = got.some((value, channel) => Math.abs(value - (wanted[channel] ?? 0)) > TOLERANCE);
  return off ? `(${x}, ${y}) is [${got.join(', ')}], expected [${wanted.join(', ')}]` : undefined;
}

const colorAt = (frame: Captured, x: number, y: number): Rgb => {
  const index = (y * frame.width + x) * 4;
  return [frame.pixels[index] ?? -1, frame.pixels[index + 1] ?? -1, frame.pixels[index + 2] ?? -1];
};
const colorGap = (a: Rgb, b: Rgb): number =>
  Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);

// A linear blend spans one source pixel, so a sample this far from an edge is pure.
const marginFor = (scale: number): number => Math.max(3, Math.ceil(scale / 2) + 1);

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
function fillEdgeCheck(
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

// Samples on a grid away from every expected edge, then the picture's edge pixels exactly (F2).
function checkFrame(
  frame: Captured,
  fixture: FixtureCase,
  clip: ClipCase,
  t: number,
  flaw: Flaw = {},
): { samples: number; edges: number; mismatches: string[] } {
  const { width, height } = frame;
  const { at, rect, scale } = expectation(
    frame,
    fixture.background,
    clip,
    ringColor(clip, t),
    flaw,
  );
  const margin = marginFor(scale);
  const mismatches: string[] = [];
  const report = (text: string | undefined) => {
    if (text !== undefined && mismatches.length < 5) mismatches.push(text);
  };

  let samples = 0;
  for (let y = margin; y < height - margin; y += SAMPLE_STEP) {
    for (let x = margin; x < width - margin; x += SAMPLE_STEP) {
      const expected = colorAwayFromEdges(at, x, y, margin);
      if (expected === undefined) continue;
      samples += 1;
      report(pixelMismatch(frame, x, y, expected));
    }
  }

  if (clip.fit === 'fit') {
    const midX = Math.floor(width / 2);
    const midY = Math.floor(height / 2);
    const right = rect.left + rect.width;
    const bottom = rect.top + rect.height;
    const probes: [number, number][] = [];
    if (rect.left > 0) probes.push([rect.left - 1, midY], [rect.left, midY]);
    if (right < width) probes.push([right - 1, midY], [right, midY]);
    if (rect.top > 0) probes.push([midX, rect.top - 1], [midX, rect.top]);
    if (bottom < height) probes.push([midX, bottom - 1], [midX, bottom]);
    for (const [x, y] of probes) report(pixelMismatch(frame, x, y, at(x, y)));
  }

  let edges = 0;
  if (clip.fit === 'fill') {
    const result = fillEdgeCheck(frame, at, margin);
    edges = result.edges;
    result.mismatches.forEach(report);
  }
  return { samples, edges, mismatches };
}

const canvasSizeOf = (aspect: { w: number; h: number }) => ({
  width: CANVAS_WIDTH,
  height: Math.round((CANVAS_WIDTH * aspect.h) / aspect.w),
});

async function openFixture(page: Page, fixture: string): Promise<void> {
  await page.goto(`/?fixture=${fixture}`);
  await expect(page.getByRole('status')).toHaveText('Last frame: t 0', { timeout: 30_000 });
}

// The pixels come back as base64: a plain array of a million numbers would be slow to serialise.
async function capture(page: Page, t: number): Promise<Captured> {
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

const engineDiagnostics = (page: Page) => page.getByRole('list', { name: 'Engine diagnostics' });
const middleOf = (clip: ClipCase) => clip.start + clip.duration / 2;
const describeClip = (clip: ClipCase) =>
  `${clip.source} turned ${(clip.rotation + clip.sourceRotation) % 360}° with ${clip.fit}`;

test('a VideoFrame made from an OffscreenCanvas has an RGB format', async ({ page }) => {
  await page.goto('/');
  const format = await page.evaluate(() => {
    const canvas = new OffscreenCanvas(8, 8);
    canvas.getContext('2d')?.fillRect(0, 0, 8, 8);
    const frame = new VideoFrame(canvas, { timestamp: 0 });
    const result = frame.format;
    frame.close();
    return result;
  });
  console.log(`VideoFrame from an OffscreenCanvas: format ${format}`);

  expect(['RGBA', 'RGBX', 'BGRA', 'BGRX']).toContain(format);
});

for (const fixture of FIXTURES) {
  test(`${fixture.name} shows every clip as the rules of rotation, fit, and bars say`, async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await openFixture(page, fixture.name);
    const canvas = canvasSizeOf(fixture.aspect);

    for (const clip of fixture.clips) {
      const t = middleOf(clip);
      const frame = await capture(page, t);
      expect(frame, 'the captured size').toMatchObject(canvas);
      expect(frame.pixels.length).toBe(canvas.width * canvas.height * 4);

      const { samples, edges, mismatches } = checkFrame(frame, fixture, clip, t);
      expect.soft(mismatches, `${describeClip(clip)} at t ${t}`).toEqual([]);
      expect.soft(samples, `${describeClip(clip)}: samples compared`).toBeGreaterThan(MIN_SAMPLES);
      if (clip.fit === 'fill') {
        expect
          .soft(edges, `${describeClip(clip)}: edges probed`)
          .toBeGreaterThanOrEqual(MIN_FILL_EDGES);
      }
    }
    await expect(engineDiagnostics(page).getByRole('listitem')).toHaveCount(0);
  });
}

test('the check fails on a wrong turn, mirror, fit, bar colour, or a picture moved by pixels', async ({
  page,
}) => {
  test.setTimeout(120_000);
  const fixture = FIXTURES[0];
  const clip = fixture?.clips[5];
  if (fixture === undefined || clip === undefined) throw new Error('the fit-16x9 fixture changed');
  await openFixture(page, fixture.name);
  const t = middleOf(clip);
  const frame = await capture(page, t);

  expect(checkFrame(frame, fixture, clip, t).mismatches).toEqual([]);
  const wrong: [string, FixtureCase, ClipCase, Flaw][] = [
    ['a turn the other way', fixture, { ...clip, rotation: 270 }, {}],
    ['a mirror', fixture, clip, { mirror: true }],
    ['the other fit', fixture, { ...clip, fit: 'fill' }, {}],
    ['bars in the other colour', { ...fixture, background: WHITE }, clip, {}],
    ['a picture one pixel to the right', fixture, clip, { shiftX: 1 }],
  ];
  for (const [label, wrongFixture, wrongClip, flaw] of wrong) {
    expect(
      checkFrame(frame, wrongFixture, wrongClip, t, flaw).mismatches.length,
      `the check must reject ${label}`,
    ).toBeGreaterThan(0);
  }

  const fillClip = fixture.clips.find((candidate) => candidate.fit === 'fill');
  if (fillClip === undefined) throw new Error('the fit-16x9 fixture has no fill clip');
  const fillTime = middleOf(fillClip);
  const fillFrame = await capture(page, fillTime);
  const fillView = (flaw: Flaw) =>
    expectation(fillFrame, fixture.background, fillClip, ringColor(fillClip, fillTime), flaw);
  const unflawed = fillView({});
  const fillMargin = marginFor(unflawed.scale);

  expect(fillEdgeCheck(fillFrame, unflawed.at, fillMargin).mismatches).toEqual([]);
  for (const flaw of [{ shiftX: 2 }, { shiftY: 2 }]) {
    expect(
      fillEdgeCheck(fillFrame, fillView(flaw).at, fillMargin).mismatches.length,
      `the fill edge probes must reject a crop moved by ${JSON.stringify(flaw)}`,
    ).toBeGreaterThan(0);
  }
});

test('oversize: a source wider than the texture limit is drawn, not failed', async ({ page }) => {
  test.setTimeout(120_000);
  await openFixture(page, 'oversize');
  const frame = await capture(page, 500_000);
  const canvas = canvasSizeOf({ w: 16, h: 9 });
  expect(frame).toMatchObject(canvas);

  const centre = pixelMismatch(frame, canvas.width / 2, canvas.height / 2, MAGENTA);
  const bar = pixelMismatch(frame, canvas.width / 2, 60, BLACK);
  expect(centre, 'the strip centre is magenta').toBeUndefined();
  expect(bar, 'above the strip is the black background').toBeUndefined();
  await expect(engineDiagnostics(page).getByRole('listitem')).toHaveCount(0);
});

test('unavailable: a missing, an absent, and a failing source are all the white background', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await openFixture(page, 'unavailable');
  const canvas = canvasSizeOf({ w: 16, h: 9 });

  for (const t of [500_000, 1_500_000, 2_500_000]) {
    const frame = await capture(page, t);
    expect(frame).toMatchObject(canvas);
    const wrong: string[] = [];
    for (let y = 0; y < canvas.height; y += 1) {
      for (let x = 0; x < canvas.width; x += 1) {
        const text = pixelMismatch(frame, x, y, WHITE);
        if (text !== undefined && wrong.length < 5) wrong.push(text);
      }
    }
    expect(wrong, `every pixel at t ${t}`).toEqual([]);
  }

  await expect(
    page.getByRole('list', { name: 'Plan diagnostics' }).getByRole('listitem'),
  ).toHaveText(['missing-asset']);
  await expect(engineDiagnostics(page).getByRole('listitem')).toHaveText([
    'source-unavailable (none)',
    'source-unavailable (error)',
  ]);
});
