import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

import { closePage, gotoWithRetry, openPlayground } from './playground';

type Rgb = readonly [number, number, number];

interface Captured {
  width: number;
  height: number;
  pixels: Buffer;
}

type LogEntry =
  | { event: 'post'; requestId: number; t: number }
  | { event: 'answer'; requestId: number; t: number; type: string };

interface MediaSourceReport {
  stats: {
    decoders: number;
    openReaders: number;
    cachedFrames: number;
    cachedBytes: number;
    pending: number;
    handedOut: number;
  };
  handedOut: number;
  closed: number;
  diagnostics: string[];
}

interface Hooks {
  media?: {
    storeMedia(name: string, base64: string): Promise<string>;
    loadMediaPlan(
      locations: Record<string, string>,
    ): Promise<{ duration: number; segments: number; diagnostics: string[] }>;
  };
  capture?(t: number): Promise<{ width: number; height: number; pixels: ArrayBuffer }>;
  renderLog?: LogEntry[];
  mediaSource?(command: 'stats' | 'dispose'): Promise<MediaSourceReport>;
}

const FIXTURE_FOLDER = resolve(import.meta.dirname, '../../../../packages/media/src/fixtures');
const PLAN_MEDIA = [
  'photo-orientation-6',
  'video-h264-aac',
  'video-rotated-90',
  'photo-png',
] as const;

// Restated from the plan: a 16:9 canvas drawn 640 wide, and Play's step of 30 frames a second cut to whole microseconds.
const CANVAS = { width: 640, height: 360 };
const STEP = 33_333;
// 2 s photo + 2.002 s video + 1 s video + 1 s photo, less the 0.5 s the crossfade overlaps.
const DURATION = 2_000_000 + 2_002_000 + 1_000_000 + 1_000_000 - 500_000;
const CROSSFADE_FROM = 2_000_000 - 500_000;
const CROSSFADE_TO = 2_000_000;
const ROTATED_START = CROSSFADE_FROM + 2_002_000;
const GUARD_MS = 120_000;

// What the generator drew, restated: four quadrants inside a ring; the video's ring tells the frame.
const RED: Rgb = [255, 0, 0];
const GREEN: Rgb = [0, 255, 0];
const BLUE: Rgb = [0, 0, 255];
const YELLOW: Rgb = [255, 255, 0];
const CYAN: Rgb = [0, 255, 255];
const BLACK: Rgb = [0, 0, 0];
const ringColour = (frame: number): Rgb => [8 * (frame % 32) + 4, 251 - 8 * (frame % 32), 128];

// Each is the tolerance decode.spec.ts measured for what the decoder or the JPEG codec makes of the
// colour drawn, plus 2: the golden frames' tolerance for the renderer's own pass.
const VIDEO_QUADRANT_TOLERANCE = 22;
const VIDEO_RING_TOLERANCE: Rgb = [6, 6, 10];
const PHOTO_TOLERANCE = 12;
const PNG_TOLERANCE = 4;
// Halfway through the crossfade a colour is the mean of two decoded ones: the mean of their tolerances, plus 2.
const MIX_PHOTO_VIDEO_TOLERANCE = 17;
const MIX_BLACK_VIDEO_RING_TOLERANCE: Rgb = [4, 4, 6];

const fixtureBytes = (name: string): Buffer => {
  const text = readFileSync(resolve(FIXTURE_FOLDER, `${name}.fixture.ts`), 'utf8');
  const start = text.indexOf("'", text.indexOf('base64:')) + 1;
  return Buffer.from(text.slice(start, text.indexOf("'", start)), 'base64');
};

const locations: Record<string, string> = {};
let page: Page;

test.beforeAll(async ({ browser }) => {
  test.setTimeout(120_000);
  page = await openPlayground(browser);
  await page.waitForFunction(
    () =>
      (globalThis as { moviemakerPlayground?: Hooks }).moviemakerPlayground?.media !== undefined,
  );
  for (const name of PLAN_MEDIA) {
    locations[name] = await page.evaluate(
      async ([storeName, data]) => {
        const hooks = (globalThis as { moviemakerPlayground?: Hooks }).moviemakerPlayground;
        return (hooks?.media as NonNullable<Hooks['media']>).storeMedia(storeName, data);
      },
      [`${name}.bin`, fixtureBytes(name).toString('base64')] as const,
    );
  }
});

test.afterAll(async () => {
  await closePage(page as Page | undefined);
});

// A new page load, so each test has a new engine worker and a new media source.
async function openPlan(fixture: 'media-plan' | 'fit-16x9') {
  await gotoWithRetry(page);
  await page.waitForFunction(() => {
    const hooks = (globalThis as { moviemakerPlayground?: Hooks }).moviemakerPlayground;
    return (
      hooks?.media !== undefined &&
      hooks.capture !== undefined &&
      hooks.renderLog !== undefined &&
      hooks.mediaSource !== undefined
    );
  });
  await settled(page);
  const before = (await readLog()).length;
  let summary: { duration: number; segments: number; diagnostics: string[] } | undefined;
  if (fixture === 'media-plan') {
    summary = await page.evaluate(async (stored) => {
      const hooks = (globalThis as { moviemakerPlayground?: Hooks }).moviemakerPlayground;
      return (hooks?.media as NonNullable<Hooks['media']>).loadMediaPlan(stored);
    }, locations);
    await page.getByLabel('Fixture').selectOption('media-plan');
  } else {
    await page.getByLabel('Fixture').selectOption(fixture);
  }
  await page.waitForFunction((count) => {
    const log = (globalThis as { moviemakerPlayground?: Hooks }).moviemakerPlayground?.renderLog;
    return log !== undefined && log.length > count && log[log.length - 1]?.event === 'answer';
  }, before);
  await page.evaluate(() => {
    const log = (globalThis as { moviemakerPlayground?: Hooks }).moviemakerPlayground?.renderLog;
    if (log !== undefined) log.length = 0;
  });
  return summary;
}

// The last entry of the render log is an answer, so no render is in flight.
const settled = (target: Page) =>
  target.waitForFunction(() => {
    const log = (globalThis as { moviemakerPlayground?: Hooks }).moviemakerPlayground?.renderLog;
    return log !== undefined && log.length > 0 && log[log.length - 1]?.event === 'answer';
  });

const readLog = (): Promise<LogEntry[]> =>
  page.evaluate(() => [
    ...((globalThis as { moviemakerPlayground?: Hooks }).moviemakerPlayground?.renderLog ?? []),
  ]);

const playButton = () => page.getByRole('button', { name: /^(Play|Pause)$/ });

// The times Play renders: every step from 0 to before the end.
function expectedTimes(): number[] {
  const times: number[] = [];
  for (let t = 0; t < DURATION; t += STEP) times.push(t);
  return times;
}

// Every post comes right after the answer to the one before it, and each answer carries its post's id and time.
function expectAlternating(log: LogEntry[]): void {
  let waiting: LogEntry | undefined;
  const problems: string[] = [];
  for (const entry of log) {
    if (entry.event === 'post') {
      if (waiting !== undefined)
        problems.push(`post ${entry.requestId} before the answer to ${waiting.requestId}`);
      waiting = entry;
    } else {
      if (waiting === undefined || waiting.requestId !== entry.requestId || waiting.t !== entry.t) {
        problems.push(`answer ${entry.requestId} at ${entry.t} does not match the post before it`);
      }
      waiting = undefined;
    }
  }
  expect(problems).toEqual([]);
  expect(waiting).toBeUndefined();
}

async function capture(t: number): Promise<Captured> {
  const { width, height, base64 } = await page.evaluate(async (time) => {
    const hook = (globalThis as { moviemakerPlayground?: Hooks }).moviemakerPlayground;
    if (hook?.capture === undefined) throw new Error('the playground has no capture hook');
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

interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

function meanOf(frame: Captured, box: Box): Rgb {
  const sums = [0, 0, 0];
  let count = 0;
  for (let y = Math.round(box.y0); y < Math.round(box.y1); y += 1) {
    for (let x = Math.round(box.x0); x < Math.round(box.x1); x += 1) {
      const at = (y * frame.width + x) * 4;
      for (let channel = 0; channel < 3; channel += 1) {
        sums[channel] = (sums[channel] as number) + (frame.pixels[at + channel] as number);
      }
      count += 1;
    }
  }
  return sums.map((sum) => sum / count) as unknown as Rgb;
}

const deviation = (actual: Rgb, expected: Rgb): number =>
  Math.max(...actual.map((value, channel) => Math.abs(value - (expected[channel] as number))));
const show = (colour: Rgb): string => colour.map((value) => value.toFixed(1)).join(',');

// A picture of `width` by `height` fitted whole into the canvas and centred.
function fitted(width: number, height: number) {
  const scale = Math.min(CANVAS.width / width, CANVAS.height / height);
  return {
    scale,
    x: (CANVAS.width - scale * width) / 2,
    y: (CANVAS.height - scale * height) / 2,
    width: scale * width,
    height: scale * height,
  };
}

// The middle of each quadrant of the displayed picture: top-left, top-right, bottom-left, bottom-right.
function quadrantBoxes(shown: ReturnType<typeof fitted>): Box[] {
  const half = 8;
  return [0.25, 0.75].flatMap((row) =>
    [0.25, 0.75].map((column) => {
      const x = shown.x + shown.width * column;
      const y = shown.y + shown.height * row;
      return { x0: x - half, y0: y - half, x1: x + half, y1: y + half };
    }),
  );
}

// Inside the ring's left side, from 35 % to 65 % of its thickness, along the middle of the picture.
function ringBox(shown: ReturnType<typeof fitted>, storedWidth: number, storedHeight: number): Box {
  const thickness = Math.round(0.1 * Math.min(storedWidth, storedHeight)) * shown.scale;
  return {
    x0: shown.x + 0.35 * thickness,
    y0: shown.y + 0.4 * shown.height,
    x1: shown.x + 0.65 * thickness,
    y1: shown.y + 0.6 * shown.height,
  };
}

function expectQuadrants(
  frame: Captured,
  shown: ReturnType<typeof fitted>,
  expected: readonly Rgb[],
  tolerance: number,
  label: string,
): void {
  for (const [index, box] of quadrantBoxes(shown).entries()) {
    const actual = meanOf(frame, box);
    expect(
      deviation(actual, expected[index] as Rgb),
      `${label} quadrant ${index}: ${show(actual)} for ${show(expected[index] as Rgb)}`,
    ).toBeLessThanOrEqual(tolerance);
  }
}

function expectNear(actual: Rgb, expected: Rgb, tolerance: number | Rgb, label: string): void {
  for (const [channel, value] of actual.entries()) {
    const limit = typeof tolerance === 'number' ? tolerance : (tolerance[channel] as number);
    expect(
      Math.abs(value - (expected[channel] as number)),
      `${label}: ${show(actual)} for ${show(expected)}`,
    ).toBeLessThanOrEqual(limit);
  }
}

// The crossfade is a linear mix of sRGB values: halfway, the mean of the two colours.
const halfway = (from: Rgb, to: Rgb): Rgb =>
  from.map((value, channel) => (value + (to[channel] as number)) / 2) as unknown as Rgb;

async function engineDiagnostics(): Promise<string[]> {
  return page
    .getByRole('list', { name: 'Engine diagnostics' })
    .getByRole('listitem')
    .allInnerTexts();
}

test('the plan is 5 502 000 µs, and Play renders every 33 333 µs step to the end, each posted after the previous answered', async () => {
  test.setTimeout(GUARD_MS + 30_000);
  const summary = await openPlan('media-plan');
  expect(summary).toEqual({ duration: DURATION, segments: 5, diagnostics: [] });

  await playButton().click();
  await expect(playButton()).toHaveText('Play', { timeout: GUARD_MS });
  await settled(page);

  const log = await readLog();
  const times = expectedTimes();
  expect(times).toHaveLength(166);
  expectAlternating(log);
  expect(log.filter((entry) => entry.event === 'post').map((entry) => entry.t)).toEqual(times);
  const answers = log.filter((entry) => entry.event === 'answer');
  expect(answers.map((entry) => entry.t)).toEqual(times);
  expect(answers.every((entry) => entry.event === 'answer' && entry.type === 'frame-ready')).toBe(
    true,
  );
  expect(answers.map((entry) => entry.requestId)).toEqual(
    [...answers.map((entry) => entry.requestId)].sort((a, b) => a - b),
  );
  await expect(page.getByRole('status')).toHaveText(`Last frame: t ${times[times.length - 1]}`);
  expect(await engineDiagnostics()).toEqual([]);
});

test('Play ends with nothing held: the media source is empty after dispose, and every frame it handed out was closed', async () => {
  test.setTimeout(GUARD_MS + 30_000);
  await openPlan('media-plan');
  await playButton().click();
  await expect(playButton()).toHaveText('Play', { timeout: GUARD_MS });
  await settled(page);

  const before = await page.evaluate(async () =>
    (globalThis as { moviemakerPlayground?: Hooks }).moviemakerPlayground?.mediaSource?.('stats'),
  );
  // One frame per render of a video clip, and each of the two photos once: the engine keeps a photo's texture.
  const frames =
    expectedTimes().filter((t) => t >= CROSSFADE_FROM && t < ROTATED_START + 1_000_000).length + 2;
  expect(frames).toBe(92);
  expect(before?.handedOut).toBe(frames);
  expect(before?.stats.handedOut).toBe(frames);
  expect(before?.diagnostics).toEqual([]);

  const after = await page.evaluate(async () =>
    (globalThis as { moviemakerPlayground?: Hooks }).moviemakerPlayground?.mediaSource?.('dispose'),
  );
  expect(after?.stats).toEqual({
    decoders: 0,
    openReaders: 0,
    cachedFrames: 0,
    cachedBytes: 0,
    pending: 0,
    handedOut: frames,
  });
  expect(after?.handedOut).toBe(frames);
  expect(after?.closed).toBe(frames);
  expect(after?.diagnostics).toEqual([]);
});

test('the frames at the start, mid-crossfade, in the rotated clip, and at the end show the pictures the fixtures drew', async () => {
  test.setTimeout(GUARD_MS);
  await openPlan('media-plan');

  // t = 0: the EXIF-6 photo, upright (48 by 64): blue, red, yellow, green, in a cyan ring, on black bars.
  const first = await capture(0);
  expect([first.width, first.height]).toEqual([CANVAS.width, CANVAS.height]);
  const photo = fitted(48, 64);
  expectQuadrants(first, photo, [BLUE, RED, YELLOW, GREEN], PHOTO_TOLERANCE, 'first frame');
  expectNear(meanOf(first, ringBox(photo, 64, 48)), CYAN, PHOTO_TOLERANCE, 'first frame ring');
  expectNear(meanOf(first, { x0: 20, y0: 150, x1: 60, y1: 210 }), BLACK, 2, 'first frame bar');

  // Halfway through the 0.5 s crossfade the photo and the video's frame 7 (source time 0.25 s) are mixed.
  const midway = (CROSSFADE_FROM + CROSSFADE_TO) / 2;
  const mixed = await capture(midway);
  // x 199, y 120: the photo's cyan ring over the video's red quadrant.
  expectNear(
    meanOf(mixed, { x0: 195, y0: 110, x1: 203, y1: 130 }),
    halfway(CYAN, RED),
    MIX_PHOTO_VIDEO_TOLERANCE,
    'crossfade, cyan over red',
  );
  // The video alone beside the photo: its ring (frame 7) over the black bar.
  expectNear(
    meanOf(mixed, { x0: 6, y0: 100, x1: 30, y1: 260 }),
    halfway(BLACK, ringColour(7)),
    MIX_BLACK_VIDEO_RING_TOLERANCE,
    'crossfade, video ring over the bar',
  );

  // The rotated clip at its source time 0.31 s (frame 9): the coded picture turned clockwise, so
  // its top left (red) is at the top right.
  const rotated = await capture(ROTATED_START + 310_000);
  const turned = fitted(180, 320);
  expectQuadrants(
    rotated,
    turned,
    [BLUE, RED, YELLOW, GREEN],
    VIDEO_QUADRANT_TOLERANCE,
    'rotated clip',
  );
  expectNear(
    meanOf(rotated, ringBox(turned, 320, 180)),
    ringColour(9),
    VIDEO_RING_TOLERANCE,
    'rotated clip ring',
  );

  // The last frame Play renders, in the PNG's clip: red, green, blue, yellow, as stored.
  const times = expectedTimes();
  const last = await capture(times[times.length - 1] as number);
  const png = fitted(40, 30);
  expectQuadrants(last, png, [RED, GREEN, BLUE, YELLOW], PNG_TOLERANCE, 'last frame');
  expectNear(meanOf(last, ringBox(png, 40, 30)), CYAN, PNG_TOLERANCE, 'last frame ring');
  expect(await engineDiagnostics()).toEqual([]);
});

test('Pause stops the posting, and Play resumes from the same time and goes on to the end', async () => {
  test.setTimeout(GUARD_MS + 30_000);
  await openPlan('media-plan');
  await playButton().click();
  await page.waitForFunction(
    () =>
      ((globalThis as { moviemakerPlayground?: Hooks }).moviemakerPlayground?.renderLog?.length ??
        0) >= 40,
  );
  await playButton().click();
  await expect(playButton()).toHaveText('Play');
  await settled(page);

  const paused = await readLog();
  expectAlternating(paused);
  const postsAtPause = paused.filter((entry) => entry.event === 'post');
  const pausedAt = postsAtPause[postsAtPause.length - 1]?.t as number;
  expect(postsAtPause.length).toBeGreaterThanOrEqual(20);
  expect(pausedAt).toBe((postsAtPause.length - 1) * STEP);

  // Nothing more is posted or answered while paused.
  await page.waitForTimeout(1_000);
  expect(await readLog()).toEqual(paused);

  await playButton().click();
  await expect(playButton()).toHaveText('Play', { timeout: GUARD_MS });
  await settled(page);
  const log = await readLog();
  expectAlternating(log);
  const posts = log.filter((entry) => entry.event === 'post');
  // The paused time is rendered again, then the steps go on to the end.
  expect(posts.slice(postsAtPause.length).map((entry) => entry.t)).toEqual(
    expectedTimes().filter((t) => t >= pausedAt),
  );
  expect(log.slice(0, paused.length)).toEqual(paused);
  expect(await engineDiagnostics()).toEqual([]);
});

test('Pause and Play at once, while a render is in flight, post nothing until it is answered', async () => {
  test.setTimeout(GUARD_MS + 30_000);
  await openPlan('media-plan');
  await playButton().click();
  await page.waitForFunction(
    () =>
      ((globalThis as { moviemakerPlayground?: Hooks }).moviemakerPlayground?.renderLog?.length ??
        0) >= 20,
  );
  // Both clicks as soon as a render is in flight, before any task that could deliver its answer.
  await page.evaluate(
    () =>
      new Promise<void>((done) => {
        const log = (globalThis as { moviemakerPlayground?: Hooks }).moviemakerPlayground
          ?.renderLog;
        const button = [...document.querySelectorAll('button')].find(
          (candidate) => candidate.textContent === 'Pause',
        );
        const poll = () => {
          if (log?.[log.length - 1]?.event !== 'post' || button === undefined) {
            setTimeout(poll, 0);
            return;
          }
          button.click();
          // React re-renders in a microtask, still before any answer, which arrives in a later task.
          void Promise.resolve()
            .then(() => Promise.resolve())
            .then(() => {
              button.click();
              done();
            });
        };
        poll();
      }),
  );
  await expect(playButton()).toHaveText('Play', { timeout: GUARD_MS });
  await settled(page);

  const log = await readLog();
  expectAlternating(log);
  const posts = log.filter((entry) => entry.event === 'post');
  // Each time once: the answer to the render in flight drove Play on.
  expect(posts.map((entry) => entry.t)).toEqual(expectedTimes());
});

test('a drawn fixture still plays through the router: no media is read, and the media source holds nothing', async () => {
  test.setTimeout(GUARD_MS);
  await openPlan('fit-16x9');

  // Clip 0 is the 120 by 80 landscape picture, fitted: red, green, blue, yellow in a cyan ring.
  const frame = await capture(0);
  const shown = fitted(120, 80);
  expectQuadrants(frame, shown, [RED, GREEN, BLUE, YELLOW], 2, 'fit-16x9');
  expectNear(meanOf(frame, ringBox(shown, 120, 80)), CYAN, 2, 'fit-16x9 ring');

  await playButton().click();
  await expect(playButton()).toHaveText('Play', { timeout: GUARD_MS });
  await settled(page);
  const log = await readLog();
  expectAlternating(log);
  expect(log.filter((entry) => entry.event === 'post').length).toBeGreaterThan(1);

  const report = await page.evaluate(async () =>
    (globalThis as { moviemakerPlayground?: Hooks }).moviemakerPlayground?.mediaSource?.('stats'),
  );
  expect(report).toEqual({
    stats: {
      decoders: 0,
      openReaders: 0,
      cachedFrames: 0,
      cachedBytes: 0,
      pending: 0,
      handedOut: 0,
    },
    handedOut: 0,
    closed: 0,
    diagnostics: [],
  });
  expect(await engineDiagnostics()).toEqual([]);
});

test('environment: Google Chrome, and the tolerances the colours rest on', async ({
  browser,
  headless,
}) => {
  test.info().annotations.push({
    type: 'environment',
    description: `Google Chrome ${browser.version()}, ${headless ? 'headless' : 'headed'}; photo ${PHOTO_TOLERANCE}, PNG ${PNG_TOLERANCE}, video quadrant ${VIDEO_QUADRANT_TOLERANCE}, ring ${VIDEO_RING_TOLERANCE.join('/')}, mix ${MIX_PHOTO_VIDEO_TOLERANCE}, ${MIX_BLACK_VIDEO_RING_TOLERANCE.join('/')}`,
  });
  expect(Object.keys(locations)).toHaveLength(PLAN_MEDIA.length);
});
