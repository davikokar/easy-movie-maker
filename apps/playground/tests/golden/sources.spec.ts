import { expect, test } from '@playwright/test';

import {
  MIN_FILL_EDGES,
  MIN_FIT_EDGES,
  MIN_SAMPLES,
  canvasSizeOf,
  capture,
  checkView,
  engineDiagnostics,
  fillEdgeCheck,
  gotoWithRetry,
  marginFor,
  openFixture,
  pixelMismatch,
} from './browser';
import type { Captured } from './browser';
import { BLACK, MAGENTA, WHITE, expectation, ringColor } from './oracle';
import type { ClipCase, Fit, Flaw, Rgb } from './oracle';

// Pixels are read exactly through the worker's capture message; the oracle is in `oracle.ts`.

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

function checkFrame(
  frame: Captured,
  fixture: FixtureCase,
  clip: ClipCase,
  t: number,
  flaw: Flaw = {},
) {
  const view = expectation(frame, fixture.background, clip, ringColor(clip, t), flaw);
  return checkView(frame, view, clip.fit);
}

const middleOf = (clip: ClipCase) => clip.start + clip.duration / 2;
const describeClip = (clip: ClipCase) =>
  `${clip.source} turned ${(clip.rotation + clip.sourceRotation) % 360}° with ${clip.fit}`;

test('a VideoFrame made from an OffscreenCanvas has an RGB format', async ({ page }) => {
  await gotoWithRetry(page);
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

      const { samples, edges, fitEdges, mismatches } = checkFrame(frame, fixture, clip, t);
      expect.soft(mismatches, `${describeClip(clip)} at t ${t}`).toEqual([]);
      expect.soft(samples, `${describeClip(clip)}: samples compared`).toBeGreaterThan(MIN_SAMPLES);
      if (clip.fit === 'fill') {
        expect
          .soft(edges, `${describeClip(clip)}: edges probed`)
          .toBeGreaterThanOrEqual(MIN_FILL_EDGES);
      } else {
        expect
          .soft(fitEdges, `${describeClip(clip)}: picture edges probed`)
          .toBeGreaterThanOrEqual(MIN_FIT_EDGES);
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
