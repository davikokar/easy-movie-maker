import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

import {
  MIN_FILL_EDGES,
  MIN_FIT_EDGES,
  MIN_SAMPLES,
  canvasSizeOf,
  capture,
  checkView,
  engineDiagnostics,
  mixedView,
  openFixture,
  viewOf,
} from './browser';
import type { Captured, FixtureCase } from './browser';
import { BLACK, WHITE, clipCase, transitionSides, zoomed } from './oracle';
import type { ClipCase, TransitionCase, TransitionFlaw } from './oracle';

// The oracle in `oracle.ts` restates each clip's own timing through a transition and the crossfade's mix.
const ASPECT_16X9 = { w: 16, h: 9 };

interface TransitionFixture extends FixtureCase {
  transitions: TransitionCase[];
}

const panZoom = {
  first: zoomed(clipCase('landscape', 0, 'fit', 0, 2_000_000), ASPECT_16X9),
  second: zoomed(clipCase('portrait', 0, 'fit', 1_000_000, 3_000_000), ASPECT_16X9),
  third: zoomed(clipCase('landscape', 90, 'fill', 3_000_000, 2_000_000), ASPECT_16X9),
};
const transitionPanZoom: TransitionFixture = {
  name: 'transition-panzoom',
  aspect: ASPECT_16X9,
  background: BLACK,
  transitions: [
    { start: 1_000_000, end: 2_000_000, outgoing: panZoom.first, incoming: panZoom.second },
    { start: 3_000_000, end: 4_000_000, outgoing: panZoom.second, incoming: panZoom.third },
  ],
};

// One video asset at two source times, then a photo.
const video = {
  first: { ...clipCase('video', 0, 'fit', 0, 2_000_000), sourceIn: 20_000 },
  second: { ...clipCase('video', 0, 'fit', 1_500_000, 2_000_000), sourceIn: 4_020_000 },
  third: clipCase('landscape', 0, 'fit', 3_000_000, 2_000_000),
};
const transitionVideo: TransitionFixture = {
  name: 'transition-video',
  aspect: ASPECT_16X9,
  background: BLACK,
  transitions: [
    { start: 1_500_000, end: 2_000_000, outgoing: video.first, incoming: video.second },
    { start: 3_000_000, end: 3_500_000, outgoing: video.second, incoming: video.third },
  ],
};

// `engine-video-limits` edits two layers of the compiled plan: clip 1's source ends at 1 770 000 (its layer
// at 1 750 000) and clip 2's layer starts at 1 750 000, inside the transition.
const videoLimits: TransitionFixture = {
  name: 'engine-video-limits',
  aspect: ASPECT_16X9,
  background: BLACK,
  transitions: [
    {
      start: 1_500_000,
      end: 2_000_000,
      outgoing: { ...video.first, duration: 1_750_000 },
      incoming: { ...video.second, start: 1_750_000 },
    },
  ],
};

const transitionCrossfade: TransitionFixture = {
  name: 'transition-crossfade',
  aspect: ASPECT_16X9,
  background: WHITE,
  transitions: [
    {
      start: 2_000_000,
      end: 3_000_000,
      outgoing: clipCase('landscape', 0, 'fit', 0, 3_000_000),
      incoming: zoomed(clipCase('portrait', 0, 'fit', 2_000_000, 3_000_000), ASPECT_16X9),
    },
  ],
};

const timesOf = ({ start, end }: TransitionCase) => {
  const quarter = (end - start) / 4;
  return {
    start,
    quarter: start + quarter,
    middle: start + 2 * quarter,
    threeQuarters: start + 3 * quarter,
    last: end - 1,
    end,
  };
};

// The mixed pictures' mismatches at `t`, as the oracle gives the crossfade there.
function mixedCheck(
  frame: Captured,
  fixture: FixtureCase,
  transition: TransitionCase,
  t: number,
  flaw?: TransitionFlaw,
) {
  const { from, to, amount } = transitionSides(transition, t, flaw);
  const view = mixedView(
    viewOf(frame, fixture, from.clip, from.time, { zoom: from.zoom }),
    viewOf(frame, fixture, to.clip, to.time, { zoom: to.zoom }),
    amount,
  );
  return checkView(frame, view, 'mixed');
}

// A frame where one clip shows alone has that clip's edges to probe.
function aloneCheck(frame: Captured, fixture: FixtureCase, clip: ClipCase, t: number) {
  return checkView(frame, viewOf(frame, fixture, clip, t), clip.fit);
}

async function expectTransition(
  page: Page,
  fixture: TransitionFixture,
  transition: TransitionCase,
): Promise<void> {
  const { outgoing, incoming } = transition;
  const times = timesOf(transition);
  for (const [name, t] of Object.entries(times)) {
    const label = `${fixture.name} ${transition.start}-${transition.end} at ${name} (t ${t})`;
    const frame = await capture(page, t);
    expect(frame, 'the captured size').toMatchObject(canvasSizeOf(fixture.aspect));
    const alone = t === times.start ? outgoing : t === times.end ? incoming : undefined;
    if (alone === undefined) {
      const { samples, mismatches } = mixedCheck(frame, fixture, transition, t);
      expect.soft(mismatches, label).toEqual([]);
      expect.soft(samples, `${label}: samples compared`).toBeGreaterThan(MIN_SAMPLES);
      continue;
    }
    const { samples, edges, fitEdges, mismatches } = aloneCheck(frame, fixture, alone, t);
    expect.soft(mismatches, label).toEqual([]);
    expect.soft(samples, `${label}: samples compared`).toBeGreaterThan(MIN_SAMPLES);
    // A zoomed `fit` picture may have no plain line to probe.
    if (alone.fit === 'fill')
      expect.soft(edges, `${label}: edges probed`).toBeGreaterThanOrEqual(MIN_FILL_EDGES);
    if (alone.fit === 'fit' && alone.panZoom === undefined) {
      expect.soft(fitEdges, `${label}: picture edges probed`).toBeGreaterThanOrEqual(MIN_FIT_EDGES);
    }
  }
}

for (const fixture of [transitionPanZoom, transitionVideo, transitionCrossfade]) {
  test(`${fixture.name} crossfades from the moving outgoing clip into the incoming one`, async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await openFixture(page, fixture.name);

    for (const transition of fixture.transitions) {
      await expectTransition(page, fixture, transition);
    }
    await expect(engineDiagnostics(page).getByRole('listitem')).toHaveCount(0);
  });
}

test('a video layer before its start shows its first frame and after its end its last', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await openFixture(page, videoLimits.name);
  const [transition] = videoLimits.transitions;
  if (transition === undefined) throw new Error('the fixture changed');
  // The same transition with the source running on past the layer's end, or from before its start.
  const outgoingRunsOn = { ...transition, outgoing: video.first };
  const incomingStartsEarly = { ...transition, incoming: video.second };

  for (const t of [1_600_000, 1_875_000, 1_999_999]) {
    const frame = await capture(page, t);
    const { samples, mismatches } = mixedCheck(frame, videoLimits, transition, t);
    expect.soft(mismatches, `t ${t}`).toEqual([]);
    expect.soft(samples, `t ${t}: samples compared`).toBeGreaterThan(MIN_SAMPLES);

    if (t === 1_875_000) {
      const unlimited = mixedCheck(frame, videoLimits, outgoingRunsOn, t).mismatches;
      expect(
        unlimited.length,
        'the check must reject an outgoing layer past its end',
      ).toBeGreaterThan(0);
    }
    if (t === 1_600_000) {
      const unlimited = mixedCheck(frame, videoLimits, incomingStartsEarly, t).mismatches;
      expect(
        unlimited.length,
        'the check must reject an incoming layer before its start',
      ).toBeGreaterThan(0);
    }
  }
  await expect(engineDiagnostics(page).getByRole('listitem')).toHaveCount(0);
});

test('the same plan and time draw the same bytes twice, also after another time', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await openFixture(page, transitionPanZoom.name);

  const first = await capture(page, 1_500_000);
  const again = await capture(page, 1_500_000);
  await capture(page, 3_500_000);
  const afterOther = await capture(page, 1_500_000);

  expect(again.pixels.equals(first.pixels), 'twice in a row').toBe(true);
  expect(afterOther.pixels.equals(first.pixels), 'after another time in between').toBe(true);
  await expect(engineDiagnostics(page).getByRole('listitem')).toHaveCount(0);
});

test('a lost WebGL context is restored with a transition drawing the same bytes', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await openFixture(page, transitionPanZoom.name);
  const before = await capture(page, 1_500_000);

  await page.getByRole('button', { name: 'Simulate context loss' }).click();
  await expect(engineDiagnostics(page)).toContainText('context-lost');
  await expect(async () => {
    await page.getByRole('button', { name: 'Render again' }).click();
    await expect(engineDiagnostics(page)).toContainText('context-restored', { timeout: 500 });
  }).toPass({ timeout: 30_000 });
  const after = await capture(page, 1_500_000);

  expect(after.pixels.equals(before.pixels), 'the same bytes after the restoration').toBe(true);
  await expect(engineDiagnostics(page)).not.toContainText('render-failed');
});

// Each flaw is shown at a time where the correct and the flawed frames differ.
const FLAWS: readonly {
  label: string;
  flaw: TransitionFlaw;
  at: 'quarter' | 'middle' | 'last';
  needs?: 'outgoing motion' | 'outgoing zoom' | 'incoming zoom';
}[] = [
  {
    label: 'the outgoing clip frozen at its start',
    flaw: 'outgoing-frozen',
    at: 'middle',
    needs: 'outgoing motion',
  },
  {
    label: 'the outgoing clip jumped to its end',
    flaw: 'outgoing-jumped',
    at: 'middle',
    needs: 'outgoing motion',
  },
  {
    label: 'the outgoing Pan & Zoom over the transition',
    flaw: 'outgoing-zoom-over-transition',
    at: 'middle',
    needs: 'outgoing zoom',
  },
  { label: 'the progress reversed', flaw: 'progress-reversed', at: 'quarter' },
  { label: 'the two sides swapped', flaw: 'sides-swapped', at: 'quarter' },
  { label: 'the outgoing side ignored', flaw: 'outgoing-ignored', at: 'middle' },
  {
    label: 'the incoming Pan & Zoom ignored',
    flaw: 'incoming-zoom-ignored',
    at: 'last',
    needs: 'incoming zoom',
  },
];

test('the checks fail on an outgoing clip frozen or jumped, progress reversed, sides swapped, or a moved crop', async ({
  page,
}) => {
  test.setTimeout(120_000);

  for (const fixture of [transitionPanZoom, transitionVideo, transitionCrossfade]) {
    await openFixture(page, fixture.name);
    for (const transition of fixture.transitions) {
      const times = timesOf(transition);
      const frames = {
        quarter: await capture(page, times.quarter),
        middle: await capture(page, times.middle),
        last: await capture(page, times.last),
      };
      const where = `${fixture.name} ${transition.start}-${transition.end}`;

      for (const at of ['quarter', 'middle', 'last'] as const) {
        expect(
          mixedCheck(frames[at], fixture, transition, times[at]).mismatches,
          `${where} at ${at}: no flaw`,
        ).toEqual([]);
      }
      for (const { label, flaw, at, needs } of FLAWS) {
        const { outgoing } = transition;
        if (
          needs === 'outgoing motion' &&
          outgoing.panZoom === undefined &&
          outgoing.source !== 'video'
        )
          continue;
        if (needs === 'outgoing zoom' && outgoing.panZoom === undefined) continue;
        if (needs === 'incoming zoom' && transition.incoming.panZoom === undefined) continue;
        const { mismatches } = mixedCheck(frames[at], fixture, transition, times[at], flaw);
        expect(
          mismatches.length,
          `${where}: the check must reject ${label} at ${at}`,
        ).toBeGreaterThan(0);
      }
    }
  }

  // A crop moved by 2 pixels: a `fill` crop on the incoming clip alone, a `fit` picture's edge on the outgoing one.
  await openFixture(page, transitionPanZoom.name);
  const fillClip = transitionPanZoom.transitions[1]?.incoming;
  const fillTime = transitionPanZoom.transitions[1]?.end;
  if (fillClip === undefined || fillTime === undefined) throw new Error('the fixture changed');
  const fillFrame = await capture(page, fillTime);
  expect(aloneCheck(fillFrame, transitionPanZoom, fillClip, fillTime).mismatches).toEqual([]);
  for (const geometry of [{ shiftX: 2 }, { shiftY: 2 }]) {
    const moved = checkView(
      fillFrame,
      viewOf(fillFrame, transitionPanZoom, fillClip, fillTime, { geometry }),
      'fill',
    );
    expect(
      moved.mismatches.length,
      `the check must reject a fill crop moved by ${JSON.stringify(geometry)}`,
    ).toBeGreaterThan(0);
  }

  await openFixture(page, transitionVideo.name);
  const fitClip = transitionVideo.transitions[0]?.outgoing;
  const fitTime = transitionVideo.transitions[0]?.start;
  if (fitClip === undefined || fitTime === undefined) throw new Error('the fixture changed');
  const fitFrame = await capture(page, fitTime);
  expect(aloneCheck(fitFrame, transitionVideo, fitClip, fitTime).mismatches).toEqual([]);
  const movedFit = checkView(
    fitFrame,
    viewOf(fitFrame, transitionVideo, fitClip, fitTime, { geometry: { shiftX: 2 } }),
    'fit',
  );
  expect(
    movedFit.mismatches.length,
    'the check must reject a fit picture moved by 2 pixels',
  ).toBeGreaterThan(0);
});
