import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

import {
  MIN_FILL_EDGES,
  MIN_FIT_EDGES,
  MIN_SAMPLES,
  canvasSizeOf,
  capture,
  checkView,
  colorAt,
  engineDiagnostics,
  fillEdgeCheck,
  marginFor,
  openFixture,
} from './browser';
import type { Captured, View } from './browser';
import {
  BLACK,
  WHITE,
  crossfadeAmount,
  crossfadeColor,
  expectation,
  orientedSize,
  panZoomRegion,
  ringColor,
  zoomInCenter,
} from './oracle';
import type { ClipCase, CrossfadeFlaw, Fit, Flaw, Rgb, Source, ZoomFlaw } from './oracle';

// The oracle in `oracle.ts` restates the picture, fit, `fill`, Pan & Zoom, and the crossfade.
const ASPECT_16X9 = { w: 16, h: 9 };
const ASPECT_4X3 = { w: 4, h: 3 };
const CLIP_US = 2_000_000;

interface FixtureCase {
  name: string;
  aspect: { w: number; h: number };
  background: Rgb;
}

const clipCase = (
  source: Source,
  rotation: number,
  fit: Fit,
  start: number,
  duration: number,
): ClipCase => ({
  source,
  sourceRotation: 0,
  rotation,
  fit,
  duration,
  speed: 1,
  sourceIn: 0,
  start,
});

// Zoom In, Center on a clip, with the rectangles of the catalog's rule, or the ones given.
const zoomed = (
  clip: ClipCase,
  aspect: { w: number; h: number },
  byHand?: ClipCase['panZoom'],
): ClipCase => ({ ...clip, panZoom: byHand ?? zoomInCenter(orientedSize(clip), aspect, clip.fit) });

const HAND_RECTANGLES = {
  from: { x: 0, y: 0, width: 1, height: 1 },
  to: { x: 0.1, y: 0.2, width: 0.5, height: 0.3 },
};

const ZOOM_CLIPS: readonly (readonly [Source, number])[] = [
  ['landscape', 0],
  ['portrait', 0],
  ['landscape', 90],
];

const panZoomFit: FixtureCase & { clips: ClipCase[] } = {
  name: 'panzoom-fit-16x9',
  aspect: ASPECT_16X9,
  background: BLACK,
  clips: [
    ...ZOOM_CLIPS.map(([source, rotation], index) =>
      zoomed(clipCase(source, rotation, 'fit', index * CLIP_US, CLIP_US), ASPECT_16X9),
    ),
    zoomed(clipCase('landscape', 0, 'fit', 3 * CLIP_US, CLIP_US), ASPECT_16X9, HAND_RECTANGLES),
  ],
};

const panZoomFill: FixtureCase & { clips: ClipCase[] } = {
  name: 'panzoom-fill-4x3',
  aspect: ASPECT_4X3,
  background: BLACK,
  clips: ZOOM_CLIPS.map(([source, rotation], index) =>
    zoomed(clipCase(source, rotation, 'fill', index * CLIP_US, CLIP_US), ASPECT_4X3),
  ),
};

const crossfadeFixture: FixtureCase = {
  name: 'transition-crossfade',
  aspect: ASPECT_16X9,
  background: WHITE,
};
const crossfadeClips = {
  first: clipCase('landscape', 0, 'fit', 0, 3_000_000),
  second: zoomed(clipCase('portrait', 0, 'fit', 2_000_000, 3_000_000), ASPECT_16X9),
  third: clipCase('landscape', 0, 'fit', 5_000_000, 2_000_000),
};
const CROSSFADE = { start: 0, end: 1_000_000 };

// Clip 1 lasts as long as its two transitions and the minimum margin need; no preset is known.
const unknownFixtures = ['unknown-presets', 'engine-unknown-presets'];
const unknownClips = {
  first: clipCase('landscape', 0, 'fit', 0, 2_100_000),
  second: clipCase('portrait', 0, 'fit', 1_100_000, 2_000_000),
};
// Clip 1 is alone until clip 2's transition starts at 1 100 000, which cuts to clip 2.
const UNKNOWN_TIMES: readonly (readonly [number, keyof typeof unknownClips])[] = [
  [0, 'first'],
  [500_000, 'first'],
  [1_099_999, 'first'],
  [1_100_000, 'second'],
  [2_100_000, 'second'],
  [3_099_999, 'second'],
];

const timesOf = (clip: ClipCase): number[] => [
  clip.start,
  clip.start + clip.duration / 2,
  clip.start + clip.duration - 1,
];

const viewOf = (
  frame: Captured,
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

// The crossfade's expectation: every colour the clip alone would show, mixed with the background.
const crossfadeView = (view: View, background: Rgb, amount: number): View => ({
  ...view,
  at: (x, y) => crossfadeColor(background, view.at(x, y), amount),
});

// A pixel this close to the background on every channel, on the border or the grid, would be a bar.
function pixelsNearBackground(frame: Captured, background: Rgb, distance: number): string[] {
  const found: string[] = [];
  for (let y = 0; y < frame.height; y += 1) {
    for (let x = 0; x < frame.width; x += 1) {
      const border = x === 0 || y === 0 || x === frame.width - 1 || y === frame.height - 1;
      if (!border && (x % 3 !== 0 || y % 3 !== 0)) continue;
      const color = colorAt(frame, x, y);
      if (
        color.every((value, channel) => Math.abs(value - (background[channel] ?? 0)) <= distance)
      ) {
        if (found.length < 5) found.push(`(${x}, ${y}) is [${color.join(', ')}]`);
      }
    }
  }
  return found;
}

const describeClip = (clip: ClipCase, t: number) =>
  `${clip.source} turned ${clip.rotation}° with ${clip.fit} at t ${t}`;

async function expectFrame(
  page: Page,
  fixture: FixtureCase,
  clip: ClipCase,
  t: number,
  minFitEdges = 0,
): Promise<Captured> {
  const frame = await capture(page, t);
  expect(frame, 'the captured size').toMatchObject(canvasSizeOf(fixture.aspect));
  const { samples, fitEdges, mismatches } = checkView(
    frame,
    viewOf(frame, fixture, clip, t),
    clip.fit,
  );
  expect.soft(mismatches, describeClip(clip, t)).toEqual([]);
  expect.soft(samples, `${describeClip(clip, t)}: samples compared`).toBeGreaterThan(MIN_SAMPLES);
  expect
    .soft(fitEdges, `${describeClip(clip, t)}: picture edges probed`)
    .toBeGreaterThanOrEqual(minFitEdges);
  return frame;
}

test('panzoom-fit-16x9 keeps the bars and shows each clip zoomed as the rules say', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await openFixture(page, panZoomFit.name);

  for (const clip of panZoomFit.clips) {
    const middle = clip.start + clip.duration / 2;
    for (const t of timesOf(clip)) {
      // Pan & Zoom starts on the whole picture; zoomed frames may have no plain line to probe.
      const frame = await expectFrame(
        page,
        panZoomFit,
        clip,
        t,
        t === clip.start ? MIN_FIT_EDGES : 0,
      );
      if (t !== middle) continue;
      const view = viewOf(frame, panZoomFit, clip, t);
      const { edges, mismatches } = fillEdgeCheck(frame, view.at, marginFor(view.scale));
      expect.soft(mismatches, `${describeClip(clip, t)}: crossings`).toEqual([]);
      expect.soft(edges, `${describeClip(clip, t)}: edges probed`).toBeGreaterThanOrEqual(4);
    }
  }
  await expect(engineDiagnostics(page).getByRole('listitem')).toHaveCount(0);
});

test('panzoom-fill-4x3 fills the canvas with each clip zoomed as the rules say', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await openFixture(page, panZoomFill.name);

  for (const clip of panZoomFill.clips) {
    for (const t of timesOf(clip)) {
      const frame = await capture(page, t);
      expect(frame, 'the captured size').toMatchObject(canvasSizeOf(panZoomFill.aspect));
      const { samples, edges, mismatches } = checkView(
        frame,
        viewOf(frame, panZoomFill, clip, t),
        'fill',
      );
      expect.soft(mismatches, describeClip(clip, t)).toEqual([]);
      expect
        .soft(samples, `${describeClip(clip, t)}: samples compared`)
        .toBeGreaterThan(MIN_SAMPLES);
      expect
        .soft(edges, `${describeClip(clip, t)}: edges probed`)
        .toBeGreaterThanOrEqual(MIN_FILL_EDGES);
      expect
        .soft(
          pixelsNearBackground(frame, panZoomFill.background, 8),
          `${describeClip(clip, t)}: bars`,
        )
        .toEqual([]);
    }
  }
  await expect(engineDiagnostics(page).getByRole('listitem')).toHaveCount(0);
});

test('transition-crossfade fades the first clip in from white and cuts to clip 2 at its transition', async ({
  page,
}) => {
  test.setTimeout(120_000);
  const { first, second, third } = crossfadeClips;
  await openFixture(page, crossfadeFixture.name);
  const canvas = canvasSizeOf(crossfadeFixture.aspect);

  const atStart = await capture(page, 0);
  expect(atStart).toMatchObject(canvas);
  const notWhite: string[] = [];
  for (let y = 0; y < canvas.height; y += 1) {
    for (let x = 0; x < canvas.width; x += 1) {
      const color = colorAt(atStart, x, y);
      if (color.some((value) => value !== 255) && notWhite.length < 5)
        notWhite.push(`(${x}, ${y})`);
    }
  }
  expect(notWhite, 'every pixel at t 0 is white').toEqual([]);

  for (const t of [250_000, 500_000, 999_999]) {
    const frame = await capture(page, t);
    const view = viewOf(frame, crossfadeFixture, first, t);
    const amount = crossfadeAmount(t, CROSSFADE.start, CROSSFADE.end);
    const { samples, fitEdges, mismatches } = checkView(
      frame,
      crossfadeView(view, crossfadeFixture.background, amount),
      'fit',
    );
    expect.soft(mismatches, `the crossfade at t ${t}`).toEqual([]);
    expect.soft(samples, `the crossfade at t ${t}: samples compared`).toBeGreaterThan(MIN_SAMPLES);
    // The earlier frames are blends with white bars, which leave no plain line to probe.
    if (t === 999_999) {
      expect
        .soft(fitEdges, `the crossfade at t ${t}: picture edges probed`)
        .toBeGreaterThanOrEqual(MIN_FIT_EDGES);
    }
  }

  for (const [clip, times] of [
    [first, [1_000_000, 1_999_999]],
    [second, [2_000_000, 2_500_000, 2_999_999, 4_000_000, 4_999_999]],
    [third, [6_000_000]],
  ] as const) {
    for (const t of times) {
      await expectFrame(page, crossfadeFixture, clip, t, t === times[0] ? MIN_FIT_EDGES : 0);
    }
  }
  await expect(engineDiagnostics(page).getByRole('listitem')).toHaveCount(0);
});

test('unknown presets draw as a cut and no motion, whether the compiler or the engine finds them', async ({
  page,
}) => {
  test.setTimeout(120_000);
  const fixture: FixtureCase = { name: '', aspect: ASPECT_16X9, background: BLACK };
  const frames = new Map<string, Captured[]>();

  for (const name of unknownFixtures) {
    await openFixture(page, name);
    const captured: Captured[] = [];
    for (const [t, which] of UNKNOWN_TIMES) {
      captured.push(
        await expectFrame(page, { ...fixture, name }, unknownClips[which], t, MIN_FIT_EDGES),
      );
    }
    frames.set(name, captured);

    const planDiagnostics = page.getByRole('list', { name: 'Plan diagnostics' });
    if (name === 'unknown-presets') {
      await expect(planDiagnostics.getByRole('listitem')).toHaveText([
        'unknown-preset',
        'unknown-preset',
        'unknown-preset',
      ]);
      await expect(engineDiagnostics(page).getByRole('listitem')).toHaveCount(0);
    } else {
      await expect(planDiagnostics.getByRole('listitem')).toHaveCount(0);
      await expect(engineDiagnostics(page).getByRole('listitem')).toHaveText([
        'preset-unavailable (unknown)',
        'preset-unavailable (unknown)',
        'preset-unavailable (unknown)',
      ]);
    }
  }

  const [fromCompiler, fromEngine] = unknownFixtures.map((name) => frames.get(name) ?? []);
  UNKNOWN_TIMES.forEach(([t], index) => {
    const same = fromCompiler?.[index]?.pixels.equals(
      fromEngine?.[index]?.pixels ?? Buffer.alloc(0),
    );
    expect(same, `both draw the same bytes at t ${t}`).toBe(true);
  });
});

test('a lost WebGL context is restored with the crossfade drawing the same bytes', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await openFixture(page, crossfadeFixture.name);
  const before = await capture(page, 500_000);

  await page.getByRole('button', { name: 'Simulate context loss' }).click();
  await expect(engineDiagnostics(page)).toContainText('context-lost');
  await expect(async () => {
    await page.getByRole('button', { name: 'Render again' }).click();
    await expect(engineDiagnostics(page)).toContainText('context-restored', { timeout: 500 });
  }).toPass({ timeout: 30_000 });
  const after = await capture(page, 500_000);

  expect(after.pixels.equals(before.pixels), 'the same bytes after the restoration').toBe(true);
  await expect(engineDiagnostics(page)).not.toContainText('render-failed');
});

test('the checks fail on Pan & Zoom reversed or ignored, a crossfade reversed or eased, fill with bars, or a moved crop', async ({
  page,
}) => {
  test.setTimeout(120_000);

  await openFixture(page, panZoomFit.name);
  const handClip = panZoomFit.clips[3];
  if (handClip === undefined) throw new Error('the panzoom-fit-16x9 fixture changed');
  const zoomTime = handClip.start + 0.75 * handClip.duration;
  const zoomFrame = await capture(page, zoomTime);
  const zoomMismatches = (flaws: { geometry?: Flaw; zoom?: ZoomFlaw }, clip = handClip) =>
    checkView(zoomFrame, viewOf(zoomFrame, panZoomFit, clip, zoomTime, flaws), 'fit').mismatches;

  expect(zoomMismatches({})).toEqual([]);
  const wrongZoom: [string, ZoomFlaw][] = [
    ['Pan & Zoom reversed', { reversed: true }],
    ['Pan & Zoom ignored', { ignored: true }],
    ['Pan & Zoom eased', { eased: true }],
  ];
  for (const [label, zoom] of wrongZoom) {
    expect(zoomMismatches({ zoom }).length, `the check must reject ${label}`).toBeGreaterThan(0);
  }

  await openFixture(page, panZoomFill.name);
  const fillClip = panZoomFill.clips[0];
  if (fillClip === undefined) throw new Error('the panzoom-fill-4x3 fixture changed');
  const fillTime = fillClip.start + fillClip.duration / 2;
  const fillFrame = await capture(page, fillTime);
  const fillView = (clip: ClipCase, geometry: Flaw = {}) =>
    viewOf(fillFrame, panZoomFill, clip, fillTime, { geometry });
  const unflawed = fillView(fillClip);
  const margin = marginFor(unflawed.scale);

  expect(checkView(fillFrame, unflawed, 'fill').mismatches).toEqual([]);
  const withBars = viewOf(fillFrame, panZoomFill, { ...fillClip, fit: 'fit' }, fillTime, {
    zoom: { ignored: true },
  });
  expect(
    checkView(fillFrame, withBars, 'fit').mismatches.length,
    'the check must reject fill with bars',
  ).toBeGreaterThan(0);
  for (const geometry of [{ shiftX: 2 }, { shiftY: 2 }]) {
    expect(
      fillEdgeCheck(fillFrame, fillView(fillClip, geometry).at, margin).mismatches.length,
      `the crossing probes must reject a crop moved by ${JSON.stringify(geometry)}`,
    ).toBeGreaterThan(0);
  }

  await openFixture(page, crossfadeFixture.name);
  const fadeTime = 250_000;
  const fadeFrame = await capture(page, fadeTime);
  const fadeMismatches = (flaw: CrossfadeFlaw) => {
    const view = viewOf(fadeFrame, crossfadeFixture, crossfadeClips.first, fadeTime);
    const amount = crossfadeAmount(fadeTime, CROSSFADE.start, CROSSFADE.end, flaw);
    return checkView(fadeFrame, crossfadeView(view, WHITE, amount), 'fit').mismatches;
  };

  expect(fadeMismatches({})).toEqual([]);
  for (const [label, flaw] of [
    ['a crossfade reversed', { reversed: true }],
    ['a crossfade eased', { eased: true }],
  ] as const) {
    expect(fadeMismatches(flaw).length, `the check must reject ${label}`).toBeGreaterThan(0);
  }
});
