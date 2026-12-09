import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

import { closePage, openPlayground } from './playground';

type Where = 'page' | 'worker';
type Rgb = readonly [number, number, number];

interface Region {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface Request {
  asset: string;
  time?: number;
  maxSize?: number;
  regions?: Region[];
  pixels?: boolean;
}

interface Stats {
  decoders: number;
  openReaders: number;
  cachedFrames: number;
  cachedBytes: number;
  pending: number;
  handedOut: number;
}

interface FrameReport {
  type: string;
  width: number;
  height: number;
  format: string;
  timestamp: number | null;
  rotation: number | null;
  flip: boolean | null;
  regions: Rgb[];
  pixels?: string;
}

interface Entry {
  outcome: 'frame' | 'none' | 'rejected' | 'hang';
  code?: string;
  message?: string;
  frame?: FrameReport;
  stats: Stats;
}

interface Report {
  entries: Entry[];
  diagnostics: { code: string; asset: string }[];
  afterDispose: Stats;
  received: number;
  closedByCheck: number;
  openFrames: number;
  openBitmaps: number;
  decoders: { created: number; live: number; peak: number };
  readersOpened: number;
  readersClosed: number;
  unhandledRejections: number;
}

type Step =
  | { type: 'frame'; request: Request }
  | { type: 'burst'; requests: Request[]; disposeAfterMs?: number }
  | { type: 'dispose' };

interface Job {
  assets: Record<string, { kind: 'photo' | 'video'; location: string; fingerprint: string }>;
  options?: { maxDecoders?: number; photoMaxSize?: number; tuning?: { requestTimeoutMs?: number } };
  guardMs: number;
  steps: Step[];
}

interface Host {
  moviemakerPlayground?: {
    media?: {
      storeMedia(name: string, base64: string): Promise<string>;
      probeMedia(
        request: { location: string; abort: 'none' },
        where: Where,
      ): Promise<{
        result: { ok: boolean; value?: { media: { metadata: Record<string, number> } } };
      }>;
    };
    decode?: { run(job: Job, where: Where): Promise<Report> };
  };
}

const FIXTURE_FOLDER = resolve(import.meta.dirname, '../../../../packages/media/src/fixtures');
const GUARD_MS = 20_000;
const CACHE_BYTES = 64 * 1_048_576;
const MAX_DECODERS = 2;
// Mediabunny closes the decoder of a dropped cursor a moment later, so a re-seek can overlap it by one.
const LIVE_DECODERS_ON_A_RESEEK = 2;

// What the generator drew, restated: four quadrants inside a ring, and on a video the ring tells the frame.
const RED: Rgb = [255, 0, 0];
const GREEN: Rgb = [0, 255, 0];
const BLUE: Rgb = [0, 0, 255];
const YELLOW: Rgb = [255, 255, 0];
const CYAN: Rgb = [0, 255, 255];
const STORED_QUADRANTS = [RED, GREEN, BLUE, YELLOW] as const;

// H.264 and JPEG decode through the decoder's own YUV to RGB path and 4:2:0 chroma, so the tolerances are
// measured, not exact: a ring over 110 frames stayed within 3.0, 1.1, and 4.9 of its colour, and a pure
// primary in a quadrant within 12 on hardware decode, about 15 before JPEG on software decode (CI's Linux Chrome).
// Ring steps are 8 apart, so a red or green tolerance under 4 cannot confuse two frames; blue never changes.
const RING_TOLERANCE: Rgb = [4, 4, 8];
const VIDEO_QUADRANT_TOLERANCE = 20;
const PHOTO_TOLERANCE = 10;
const PNG_TOLERANCE = 2;

const ringColour = (frame: number): Rgb => [8 * (frame % 32) + 4, 251 - 8 * (frame % 32), 128];

interface VideoFixture {
  name: string;
  frames: number;
  rateNumerator: number;
  rateDenominator: number;
  duration: number;
}
// The numbers the generator was asked for: frame count and rate; the duration is frames over rate.
const VIDEO_AAC: VideoFixture = {
  name: 'video-h264-aac',
  frames: 60,
  rateNumerator: 30000,
  rateDenominator: 1001,
  duration: 2_002_000,
};
const VIDEO_PLAIN: VideoFixture = {
  name: 'video-h264',
  frames: 50,
  rateNumerator: 25,
  rateDenominator: 1,
  duration: 2_000_000,
};
const VIDEOS = [VIDEO_AAC, VIDEO_PLAIN] as const;
const idealStart = (video: VideoFixture, frame: number): number =>
  (frame * video.rateDenominator * 1_000_000) / video.rateNumerator;

const OTHER_FIXTURES = [
  'video-rotated-90',
  'video-mirrored',
  'audio-aac',
  'photo-no-exif',
  'photo-png',
  ...[1, 2, 3, 4, 5, 6, 7, 8].map((orientation) => `photo-orientation-${orientation}`),
];

// Where the stored picture's red, green, blue, and yellow end up in the upright picture, from the EXIF
// orientation table: top-left, top-right, bottom-left, bottom-right.
const UPRIGHT_QUADRANTS: Record<number, readonly Rgb[]> = {
  1: [RED, GREEN, BLUE, YELLOW],
  2: [GREEN, RED, YELLOW, BLUE],
  3: [YELLOW, BLUE, GREEN, RED],
  4: [BLUE, YELLOW, RED, GREEN],
  5: [RED, BLUE, GREEN, YELLOW],
  6: [BLUE, RED, YELLOW, GREEN],
  7: [YELLOW, GREEN, BLUE, RED],
  8: [GREEN, YELLOW, RED, BLUE],
};

function fixtureBytes(name: string): Buffer {
  const text = readFileSync(resolve(FIXTURE_FOLDER, `${name}.fixture.ts`), 'utf8');
  const start = text.indexOf("'", text.indexOf('base64:')) + 1;
  return Buffer.from(text.slice(start, text.indexOf("'", start)), 'base64');
}

// Every file here is under 3 MiB, so its fingerprint hashes all of it.
async function fingerprintOf(bytes: Uint8Array): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new Uint8Array(bytes)));
  const hex = Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `fp1-${bytes.length}-${hex}`;
}

// A mulberry32, so every random order and scrub is the same on each run.
function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    [result[index], result[other]] = [result[other] as T, result[index] as T];
  }
  return result;
}

const maxDeviation = (actual: Rgb, expected: Rgb): number =>
  Math.max(...actual.map((value, channel) => Math.abs(value - (expected[channel] as number))));

function within(actual: Rgb, expected: Rgb, tolerance: number | Rgb): boolean {
  return actual.every((value, channel) => {
    const limit = typeof tolerance === 'number' ? tolerance : (tolerance[channel] as number);
    return Math.abs(value - (expected[channel] as number)) <= limit;
  });
}

const show = (colour: Rgb): string => colour.map((value) => value.toFixed(1)).join(',');

// A rectangle inside the ring of a picture `width` by `height` where only the ring's colour is.
function ringRegion(width: number, height: number): Region {
  const edge = Math.round(0.1 * Math.min(width, height));
  return {
    x: 2 * edge,
    y: Math.floor(edge / 4),
    width: width - 4 * edge,
    height: Math.max(1, Math.floor(edge / 2)),
  };
}

// The middle fifth of each quadrant: top-left, top-right, bottom-left, bottom-right.
function quadrantRegions(width: number, height: number): Region[] {
  const regionWidth = Math.floor(width / 5);
  const regionHeight = Math.floor(height / 5);
  return [1, 3].flatMap((row) =>
    [1, 3].map((column) => ({
      x: Math.floor((width * column) / 4 - regionWidth / 2),
      y: Math.floor((height * row) / 4 - regionHeight / 2),
      width: regionWidth,
      height: regionHeight,
    })),
  );
}

let page: Page;
const stored = new Map<
  string,
  { kind: 'photo' | 'video'; location: string; fingerprint: string }
>();
// The presentation times of each video's frames: the rate asked for, rounded to whole microseconds.
const frameTimes = new Map(
  VIDEOS.map((video) => [
    video.name,
    Array.from({ length: video.frames }, (_, frame) => Math.round(idealStart(video, frame))),
  ]),
);

async function store(name: string, bytes: Buffer, kind: 'photo' | 'video'): Promise<void> {
  const location = await page.evaluate(
    async ([storeName, data]) => {
      const hook = (globalThis as Host).moviemakerPlayground?.media;
      if (hook === undefined) throw new Error('the playground has no media check');
      return hook.storeMedia(storeName, data);
    },
    [`${name}.bin`, bytes.toString('base64')] as const,
  );
  stored.set(name, { kind, location, fingerprint: await fingerprintOf(bytes) });
}

const kindOf = (name: string): 'photo' | 'video' => (name.startsWith('photo') ? 'photo' : 'video');

function jobOf(
  names: readonly string[],
  steps: Step[],
  options: Job['options'] = undefined,
  guardMs = GUARD_MS,
): Job {
  const assets: Job['assets'] = {};
  for (const name of names) {
    const asset = stored.get(name);
    if (asset === undefined) throw new Error(`${name} was not stored`);
    assets[name] = asset;
  }
  return { assets, ...(options ? { options } : {}), guardMs, steps };
}

function run(job: Job, where: Where): Promise<Report> {
  return page.evaluate(
    async ([jobToRun, at]) => {
      const hook = (globalThis as Host).moviemakerPlayground?.decode;
      if (hook === undefined) throw new Error('the playground has no decode check');
      return hook.run(jobToRun, at);
    },
    [job, where] as const,
  );
}

const frames = (requests: Request[]): Step[] =>
  requests.map((request) => ({ type: 'frame', request }));

// After `dispose` nothing is held, every frame the source handed out was closed once, and nothing leaked.
function expectNothingHeld(report: Report, handedOut: number): void {
  expect(report.afterDispose).toEqual({
    decoders: 0,
    openReaders: 0,
    cachedFrames: 0,
    cachedBytes: 0,
    pending: 0,
    handedOut,
  });
  expect(report.received).toBe(handedOut);
  expect(report.closedByCheck).toBe(handedOut);
  expect(report.openFrames).toBe(0);
  expect(report.openBitmaps).toBe(0);
  expect(report.decoders.live).toBe(0);
  expect(report.readersClosed).toBe(report.readersOpened);
  expect(report.unhandledRejections).toBe(0);
  expect(report.entries.filter((entry) => entry.outcome === 'hang')).toEqual([]);
}

// The ring step of a video frame, as a list of everything that disagrees with `frame`.
function videoProblems(
  entry: Entry,
  expectedFrame: number,
  times: number[],
  label: string,
): string[] {
  const problems: string[] = [];
  if (entry.outcome !== 'frame' || entry.frame === undefined) {
    return [`${label}: ${entry.outcome} ${entry.code ?? ''}`];
  }
  const { frame } = entry;
  // A frame's own timestamp is its time cut to whole microseconds; the times here are rounded.
  const lag = (times[expectedFrame] as number) - (frame.timestamp ?? Number.NaN);
  if (!(lag >= 0 && lag <= 1)) {
    problems.push(
      `${label}: timestamp ${String(frame.timestamp)}, expected ${String(times[expectedFrame])}`,
    );
  }
  if (frame.type !== 'VideoFrame' || frame.width !== 320 || frame.height !== 180) {
    problems.push(`${label}: ${frame.type} ${frame.width}x${frame.height}`);
  }
  const ring = frame.regions[0] as Rgb;
  if (!within(ring, ringColour(expectedFrame), RING_TOLERANCE)) {
    problems.push(`${label}: ring ${show(ring)}, expected ${show(ringColour(expectedFrame))}`);
  }
  return problems;
}

const RING_ONLY: Region[] = [ringRegion(320, 180)];

// The frame presented at `time`: the last whose time is at or before it, the first before the first.
function frameAt(times: readonly number[], time: number): number {
  let found = 0;
  times.forEach((start, index) => {
    if (start <= time) found = index;
  });
  return found;
}

// For every frame: its own time, 1 µs after, the middle, and 1 µs before the next frame (or the end).
function boundaryRequests(video: VideoFixture, times: number[]) {
  const cases: { frame: number; time: number; label: string }[] = [];
  times.forEach((start, frame) => {
    const end = times[frame + 1] ?? video.duration;
    const label = `${video.name} frame ${frame}`;
    cases.push({ frame, time: start, label: `${label} at its time` });
    cases.push({ frame, time: start + 1, label: `${label} 1 µs after` });
    cases.push({ frame, time: Math.floor((start + end) / 2), label: `${label} in the middle` });
    cases.push({ frame, time: end - 1, label: `${label} 1 µs before the next` });
  });
  return cases;
}

test.beforeAll(async ({ browser }) => {
  test.setTimeout(180_000);
  page = await openPlayground(browser);
  await page.waitForFunction(() => {
    const hooks = (globalThis as Host).moviemakerPlayground;
    return hooks?.media !== undefined && hooks.decode !== undefined;
  });
  for (const video of VIDEOS) await store(video.name, fixtureBytes(video.name), 'video');
  for (const name of OTHER_FIXTURES) await store(name, fixtureBytes(name), kindOf(name));
});

test.afterAll(async () => {
  await closePage(page as Page | undefined);
});

test('environment: Chrome, and the numbers the colour tolerances rest on', async ({
  browser,
  headless,
}) => {
  test.info().annotations.push({
    type: 'environment',
    description: `Google Chrome ${browser.version()}, ${headless ? 'headless' : 'headed'}; ring tolerance ${RING_TOLERANCE.join('/')}, video quadrant ${VIDEO_QUADRANT_TOLERANCE}, photo ${PHOTO_TOLERANCE}, PNG ${PNG_TOLERANCE}`,
  });
  expect(stored.size).toBe(2 + OTHER_FIXTURES.length);
});

for (const where of ['worker', 'page'] as const) {
  for (const video of VIDEOS) {
    test(`${video.name} on the ${where}: every frame comes back at its time, 1 µs after, in the middle, and 1 µs before the next, in order`, async () => {
      test.setTimeout(120_000);
      const times = frameTimes.get(video.name) ?? [];
      const cases = boundaryRequests(video, times);

      const report = await run(
        jobOf(
          [video.name],
          frames(cases.map(({ time }) => ({ asset: video.name, time, regions: RING_ONLY }))),
        ),
        where,
      );

      expect(report.entries).toHaveLength(4 * video.frames);
      const problems = cases.flatMap(({ frame, label }, index) =>
        videoProblems(report.entries[index] as Entry, frame, times, label),
      );
      expect(problems).toEqual([]);
      expectNothingHeld(report, 4 * video.frames);
    });
  }
}

for (const video of VIDEOS) {
  test(`${video.name}: the same requests in seeded random order give the same frames`, async () => {
    test.setTimeout(120_000);
    const times = frameTimes.get(video.name) ?? [];
    const cases = shuffled(boundaryRequests(video, times), seeded(20261207));

    const report = await run(
      jobOf(
        [video.name],
        frames(cases.map(({ time }) => ({ asset: video.name, time, regions: RING_ONLY }))),
      ),
      'page',
    );

    expect(report.entries).toHaveLength(4 * video.frames);
    const problems = cases.flatMap(({ frame, label }, index) =>
      videoProblems(report.entries[index] as Entry, frame, times, label),
    );
    expect(problems).toEqual([]);
    expectNothingHeld(report, 4 * video.frames);
  });

  test(`${video.name}: a time before the first frame gives the first, and a time past the end gives the last`, async () => {
    const times = frameTimes.get(video.name) ?? [];
    const last = video.frames - 1;
    const cases = [
      { time: 0, frame: 0, label: 'at 0' },
      { time: video.duration, frame: last, label: 'at the duration' },
      { time: video.duration + 5_000_000, frame: last, label: 'long past the end' },
      { time: 0, frame: 0, label: 'back at 0' },
    ];

    const report = await run(
      jobOf(
        [video.name],
        frames(cases.map(({ time }) => ({ asset: video.name, time, regions: RING_ONLY }))),
      ),
      'worker',
    );

    expect(report.entries).toHaveLength(4);
    const problems = cases.flatMap(({ frame, label }, index) =>
      videoProblems(report.entries[index] as Entry, frame, times, `${video.name} ${label}`),
    );
    expect(problems).toEqual([]);
    expectNothingHeld(report, 4);
  });

  test(`${video.name}: seeking backward frame by frame and then forward again finds every frame`, async () => {
    test.setTimeout(120_000);
    const times = frameTimes.get(video.name) ?? [];
    const order = [
      ...times.map((_, frame) => video.frames - 1 - frame),
      ...times.map((_, frame) => frame),
    ];

    const report = await run(
      jobOf(
        [video.name],
        frames(
          order.map((frame) => ({
            asset: video.name,
            time: times[frame] as number,
            regions: RING_ONLY,
          })),
        ),
      ),
      'worker',
    );

    expect(report.entries).toHaveLength(2 * video.frames);
    const problems = order.flatMap((frame, index) =>
      videoProblems(report.entries[index] as Entry, frame, times, `${video.name} frame ${frame}`),
    );
    expect(problems).toEqual([]);
    expect(Math.max(...report.entries.map((entry) => entry.stats.decoders))).toBeLessThanOrEqual(1);
    expectNothingHeld(report, 2 * video.frames);
  });

  test(`${video.name}: playing frame after frame decodes with one decoder per key frame interval at most, and one inside the first`, async () => {
    test.setTimeout(120_000);
    const times = frameTimes.get(video.name) ?? [];
    // Key frames are 0.5 s apart in the fixtures (the generator asked for it), so 2 s holds 4 intervals.
    const keyIntervals = 4;
    const insideTheFirst = 12;

    const first = await run(
      jobOf(
        [video.name],
        frames(
          times
            .slice(0, insideTheFirst)
            .map((time) => ({ asset: video.name, time, regions: RING_ONLY })),
        ),
      ),
      'worker',
    );
    const all = await run(
      jobOf(
        [video.name],
        frames(times.map((time) => ({ asset: video.name, time, regions: RING_ONLY }))),
      ),
      'worker',
    );

    expect(first.entries).toHaveLength(insideTheFirst);
    expect(first.decoders.created).toBe(1);
    expect(all.entries).toHaveLength(video.frames);
    expect(all.decoders.created).toBeGreaterThanOrEqual(1);
    expect(all.decoders.created).toBeLessThanOrEqual(keyIntervals);
    expect(all.decoders.peak).toBeLessThanOrEqual(LIVE_DECODERS_ON_A_RESEEK);
    expect(
      all.entries.flatMap((entry, frame) => videoProblems(entry, frame, times, `frame ${frame}`)),
    ).toEqual([]);
    expectNothingHeld(first, insideTheFirst);
    expectNothingHeld(all, video.frames);
  });
}

test('video-rotated-90 and video-mirrored come back as coded, 320 by 180 with no rotation or flip of their own', async () => {
  const requests: Request[] = ['video-rotated-90', 'video-mirrored'].flatMap((asset) =>
    [0, 300_000].map((time) => ({
      asset,
      time,
      regions: [ringRegion(320, 180), ...quadrantRegions(320, 180)],
    })),
  );

  const report = await run(
    jobOf(['video-rotated-90', 'video-mirrored'], frames(requests)),
    'worker',
  );

  expect(report.entries).toHaveLength(4);
  for (const [index, entry] of report.entries.entries()) {
    const frame = entry.frame as FrameReport;
    expect([frame.width, frame.height], `request ${index}`).toEqual([320, 180]);
    expect(frame.type).toBe('VideoFrame');
    expect([null, 0], `rotation of request ${index}`).toContain(frame.rotation);
    expect([null, false], `flip of request ${index}`).toContain(frame.flip);
    // The coded picture, unturned and unflipped: red, green, blue, yellow from the top left.
    const seen = frame.regions.slice(1);
    for (const [quadrant, colour] of STORED_QUADRANTS.entries()) {
      const actual = seen[quadrant] as Rgb;
      expect(
        maxDeviation(actual, colour),
        `request ${index} quadrant ${quadrant}: ${show(actual)}`,
      ).toBeLessThanOrEqual(VIDEO_QUADRANT_TOLERANCE);
    }
  }
  // Frame 0 and the frame at 0.3 s (frame 9 at 30 frames a second) tell apart by their rings.
  for (const [index, expectedFrame] of [0, 9, 0, 9].entries()) {
    const ring = (report.entries[index] as Entry).frame?.regions[0] as Rgb;
    expect(within(ring, ringColour(expectedFrame), RING_TOLERANCE), `ring ${show(ring)}`).toBe(
      true,
    );
  }
  expectNothingHeld(report, 4);
});

for (const orientation of [1, 2, 3, 4, 5, 6, 7, 8]) {
  test(`photo-orientation-${orientation} comes back upright: its colours where the EXIF transform puts them`, async () => {
    const name = `photo-orientation-${orientation}`;
    const sideways = orientation >= 5;
    const [width, height] = sideways ? [48, 64] : [64, 48];

    const report = await run(
      jobOf(
        [name],
        frames([
          { asset: name, regions: [...quadrantRegions(width, height), ringRegion(width, height)] },
        ]),
      ),
      'worker',
    );

    expect(report.entries).toHaveLength(1);
    const frame = report.entries[0]?.frame as FrameReport;
    expect(frame.type).toBe('ImageBitmap');
    expect([frame.width, frame.height]).toEqual([width, height]);
    const expected = UPRIGHT_QUADRANTS[orientation] as readonly Rgb[];
    const seen = frame.regions;
    for (const [quadrant, colour] of expected.entries()) {
      const actual = seen[quadrant] as Rgb;
      expect(
        maxDeviation(actual, colour),
        `quadrant ${quadrant}: ${show(actual)}`,
      ).toBeLessThanOrEqual(PHOTO_TOLERANCE);
    }
    expect(maxDeviation(seen[4] as Rgb, CYAN), `ring ${show(seen[4] as Rgb)}`).toBeLessThanOrEqual(
      PHOTO_TOLERANCE,
    );
    expectNothingHeld(report, 1);
  });
}

test('photo-no-exif is 48 by 64 as stored, and photo-png 40 by 30 with its exact colours', async () => {
  const report = await run(
    jobOf(
      ['photo-no-exif', 'photo-png'],
      frames([
        { asset: 'photo-no-exif', regions: quadrantRegions(48, 64) },
        { asset: 'photo-png', regions: quadrantRegions(40, 30) },
      ]),
    ),
    'worker',
  );

  expect(report.entries).toHaveLength(2);
  const [jpeg, png] = report.entries.map((entry) => entry.frame as FrameReport);
  expect([jpeg?.width, jpeg?.height]).toEqual([48, 64]);
  expect([png?.width, png?.height]).toEqual([40, 30]);
  for (const [quadrant, colour] of STORED_QUADRANTS.entries()) {
    expect(
      maxDeviation(jpeg?.regions[quadrant] as Rgb, colour),
      `jpeg quadrant ${quadrant}`,
    ).toBeLessThanOrEqual(PHOTO_TOLERANCE);
    expect(
      maxDeviation(png?.regions[quadrant] as Rgb, colour),
      `png quadrant ${quadrant}`,
    ).toBeLessThanOrEqual(PNG_TOLERANCE);
  }
  expectNothingHeld(report, 2);
});

test('a smaller maxSize or photoMaxSize shrinks a photo to the longer side asked for, its colours still where they were', async () => {
  const cases = [
    // The oriented size of photo-orientation-6 is 48 by 64: the longer side 64 becomes 32, the other 48 × 32 / 64.
    { asset: 'photo-orientation-6', maxSize: 32, width: 24, height: 32, quadrants: 6 },
    { asset: 'photo-orientation-1', maxSize: 32, width: 32, height: 24, quadrants: 1 },
    // A maxSize at or above the longer side leaves the photo as it is.
    { asset: 'photo-orientation-1', maxSize: 64, width: 64, height: 48, quadrants: 1 },
    { asset: 'photo-orientation-8', maxSize: 4096, width: 48, height: 64, quadrants: 8 },
  ];

  const report = await run(
    jobOf(
      cases.map(({ asset }) => asset),
      frames(
        cases.map(({ asset, maxSize, width, height }) => ({
          asset,
          maxSize,
          regions: quadrantRegions(width, height),
        })),
      ),
    ),
    'worker',
  );
  const limited = await run(
    jobOf(
      ['photo-orientation-1'],
      frames([{ asset: 'photo-orientation-1', maxSize: 4096, regions: quadrantRegions(16, 12) }]),
      { photoMaxSize: 16 },
    ),
    'worker',
  );

  expect(report.entries).toHaveLength(4);
  for (const [index, { width, height, quadrants }] of cases.entries()) {
    const frame = report.entries[index]?.frame as FrameReport;
    expect([frame.width, frame.height], `case ${index}`).toEqual([width, height]);
    for (const [quadrant, colour] of (UPRIGHT_QUADRANTS[quadrants] as readonly Rgb[]).entries()) {
      expect(
        maxDeviation(frame.regions[quadrant] as Rgb, colour),
        `case ${index} quadrant ${quadrant}`,
      ).toBeLessThanOrEqual(PHOTO_TOLERANCE);
    }
  }
  const small = limited.entries[0]?.frame as FrameReport;
  expect([small.width, small.height]).toEqual([16, 12]);
  expectNothingHeld(report, 4);
  expectNothingHeld(limited, 1);
});

test('a smaller maxSize shrinks a video frame to the longer side asked for, keeping its ring and quadrants', async () => {
  const times = frameTimes.get('video-h264') ?? [];
  const frame = 13;

  const report = await run(
    jobOf(
      ['video-h264'],
      frames([
        {
          asset: 'video-h264',
          time: times[frame] as number,
          maxSize: 160,
          regions: [ringRegion(160, 90), ...quadrantRegions(160, 90)],
        },
        { asset: 'video-h264', time: times[frame] as number, maxSize: 320, regions: [] },
      ]),
    ),
    'worker',
  );

  expect(report.entries).toHaveLength(2);
  const small = report.entries[0]?.frame as FrameReport;
  const whole = report.entries[1]?.frame as FrameReport;
  expect([small.width, small.height, small.type]).toEqual([160, 90, 'VideoFrame']);
  expect(small.timestamp).toBe(times[frame]);
  expect([whole.width, whole.height]).toEqual([320, 180]);
  expect(
    within(small.regions[0] as Rgb, ringColour(frame), RING_TOLERANCE),
    `ring ${show(small.regions[0] as Rgb)}`,
  ).toBe(true);
  for (const [quadrant, colour] of STORED_QUADRANTS.entries()) {
    expect(
      maxDeviation(small.regions[quadrant + 1] as Rgb, colour),
      `quadrant ${quadrant}`,
    ).toBeLessThanOrEqual(VIDEO_QUADRANT_TOLERANCE);
  }
  expectNothingHeld(report, 2);
});

test('an audio file, a photo asked for as video, a video asked for as photo, a missing file, and a wrong size are each no frame, with their diagnostic', async () => {
  const asKind = (name: string, kind: 'photo' | 'video') => ({
    ...(stored.get(name) as { location: string; fingerprint: string }),
    kind,
  });
  const job = jobOf(['audio-aac'], frames([{ asset: 'audio-aac', time: 0 }]));
  job.assets['audio-as-photo'] = asKind('audio-aac', 'photo');
  job.assets['video-as-photo'] = asKind('video-h264', 'photo');
  job.assets['photo-as-video'] = asKind('photo-orientation-1', 'video');
  job.assets['missing'] = {
    kind: 'video',
    location: 'opfs:data/missing.bin',
    fingerprint: `fp1-100-${'0'.repeat(64)}`,
  };
  job.assets['wrong-size'] = {
    ...asKind('video-h264', 'video'),
    fingerprint: `fp1-${fixtureBytes('video-h264').length + 1}-${'0'.repeat(64)}`,
  };
  job.steps.push(
    ...frames([
      { asset: 'audio-as-photo' },
      { asset: 'video-as-photo' },
      { asset: 'photo-as-video', time: 0 },
      { asset: 'missing', time: 0 },
      { asset: 'wrong-size', time: 0 },
    ]),
  );

  const report = await run(job, 'worker');

  expect(report.entries.map((entry) => entry.outcome)).toEqual(Array(6).fill('none'));
  expect(report.diagnostics).toEqual([
    // audio-as-photo is the same file and code as the first: reported once.
    { code: 'unsupported-media', asset: 'audio-aac' },
    { code: 'unsupported-media', asset: 'video-as-photo' },
    { code: 'unsupported-media', asset: 'photo-as-video' },
    { code: 'source-missing', asset: 'missing' },
    { code: 'source-changed', asset: 'wrong-size' },
  ]);
  expectNothingHeld(report, 0);
});

test('a truncated video or photo is a typed outcome, never a hang, and leaves no decoder, reader, or frame open', async () => {
  const whole = fixtureBytes('video-h264-aac');
  const jpeg = fixtureBytes('photo-orientation-1');
  const files = [
    { name: 'half-video', bytes: whole.subarray(0, Math.floor(whole.length / 2)), kind: 'video' },
    { name: 'kib-video', bytes: whole.subarray(0, 1024), kind: 'video' },
    { name: 'twelve-byte-photo', bytes: jpeg.subarray(0, 12), kind: 'photo' },
    { name: 'half-photo', bytes: jpeg.subarray(0, Math.floor(jpeg.length / 2)), kind: 'photo' },
  ] as const;
  for (const { name, bytes, kind } of files) await store(name, bytes, kind);
  const asked: Request[] = [
    { asset: 'half-video', time: 0 },
    { asset: 'half-video', time: 1_900_000 },
    { asset: 'kib-video', time: 0 },
    { asset: 'twelve-byte-photo' },
    { asset: 'half-photo' },
  ];

  const report = await run(
    jobOf(
      files.map(({ name }) => name),
      frames(asked),
    ),
    'worker',
  );

  expect(report.entries).toHaveLength(5);
  test.info().annotations.push({
    type: 'truncated',
    description: report.entries
      .map(
        (entry, index) =>
          `${asked[index]?.asset}@${asked[index]?.time ?? '-'}: ${entry.outcome} ${entry.code ?? ''}`,
      )
      .join('; '),
  });
  const known = [
    'source-missing',
    'source-changed',
    'source-unreadable',
    'unsupported-media',
    'invalid-media',
    'video-codec-unsupported',
    'photo-too-large',
    'photo-orientation-mismatch',
    'decode-failed',
    'decode-timeout',
  ];
  for (const [index, entry] of report.entries.entries()) {
    expect(['frame', 'none', 'rejected'], `request ${index}: ${entry.outcome}`).toContain(
      entry.outcome,
    );
    if (entry.outcome === 'rejected') expect(known).toContain(entry.code);
  }
  for (const { code } of report.diagnostics) expect(known).toContain(code);
  // A file cut inside its media data may still give the frames before the cut; one with nothing to read gives none.
  for (const index of [2, 3, 4]) {
    expect(['none', 'rejected'], `request ${index}`).toContain(report.entries[index]?.outcome);
  }
  const failed = report.entries.filter((entry) => entry.outcome !== 'frame');
  expect(report.diagnostics).toHaveLength(failed.length);
  expectNothingHeld(report, report.entries.length - failed.length);
});

test('a request that cannot finish in 1 ms is rejected as decode-timeout, for a video and a photo, and leaves nothing open', async () => {
  const report = await run(
    jobOf(
      ['video-h264-aac', 'photo-orientation-3'],
      frames([{ asset: 'video-h264-aac', time: 500_000 }, { asset: 'photo-orientation-3' }]),
      { tuning: { requestTimeoutMs: 1 } },
    ),
    'worker',
  );

  expect(report.entries.map((entry) => [entry.outcome, entry.code])).toEqual([
    ['rejected', 'decode-timeout'],
    ['rejected', 'decode-timeout'],
  ]);
  expect(report.diagnostics.map(({ code }) => code)).toEqual(['decode-timeout', 'decode-timeout']);
  expectNothingHeld(report, 0);
});

test('disposing while requests are pending settles every one of them, and asking afterward gives no frame at once', async () => {
  const times = frameTimes.get('video-h264-aac') ?? [];
  const burst: Request[] = [
    ...[50, 10, 40, 20].map((frame) => ({ asset: 'video-h264-aac', time: times[frame] as number })),
    ...[30, 5].map((frame) => ({
      asset: 'video-h264',
      time: (frameTimes.get('video-h264') ?? [])[frame] as number,
    })),
    { asset: 'photo-orientation-5' },
    { asset: 'photo-orientation-2' },
  ];

  const report = await run(
    jobOf(
      ['video-h264-aac', 'video-h264', 'photo-orientation-5', 'photo-orientation-2'],
      [
        { type: 'burst', requests: burst, disposeAfterMs: 1 },
        ...frames([{ asset: 'video-h264-aac', time: 0 }, { asset: 'photo-orientation-5' }]),
      ],
    ),
    'worker',
  );

  expect(report.entries).toHaveLength(10);
  for (const [index, entry] of report.entries.entries()) {
    expect(['frame', 'none'], `request ${index}: ${entry.outcome} ${entry.code ?? ''}`).toContain(
      entry.outcome,
    );
  }
  expect(report.entries.slice(8).map((entry) => entry.outcome)).toEqual(['none', 'none']);
  const delivered = report.entries.filter((entry) => entry.outcome === 'frame').length;
  expectNothingHeld(report, delivered);
});

test('three videos asked for in turn never hold more than two decoders, and one decoder when maxDecoders is 1', async () => {
  test.setTimeout(120_000);
  const aac = frameTimes.get('video-h264-aac') ?? [];
  const plain = frameTimes.get('video-h264') ?? [];
  const turns = Array.from({ length: 30 }, (_, round) => round).flatMap((round): Request[] => [
    { asset: 'video-h264-aac', time: aac[(round * 7) % 60] as number, regions: RING_ONLY },
    { asset: 'video-h264', time: plain[(round * 11) % 50] as number, regions: RING_ONLY },
    { asset: 'video-rotated-90', time: ((round * 3) % 30) * 33_333 },
  ]);
  const names = ['video-h264-aac', 'video-h264', 'video-rotated-90'];

  const two = await run(jobOf(names, frames(turns)), 'worker');
  const one = await run(jobOf(names, frames(turns), { maxDecoders: 1 }), 'worker');

  expect(two.entries).toHaveLength(90);
  expect(one.entries).toHaveLength(90);
  expect(Math.max(...two.entries.map((entry) => entry.stats.decoders))).toBeLessThanOrEqual(
    MAX_DECODERS,
  );
  expect(Math.max(...two.entries.map((entry) => entry.stats.openReaders))).toBeLessThanOrEqual(
    MAX_DECODERS,
  );
  test.info().annotations.push({
    type: 'decoders',
    description: `maxDecoders 2: ${JSON.stringify(two.decoders)}; maxDecoders 1: ${JSON.stringify(one.decoders)}`,
  });
  // A torn-down slot's decoder closes a moment later inside Mediabunny, while the replacement opens: one overlap.
  expect(two.decoders.peak).toBeLessThanOrEqual(MAX_DECODERS + 1);
  expect(two.decoders.created).toBeGreaterThan(MAX_DECODERS);
  expect(Math.max(...one.entries.map((entry) => entry.stats.decoders))).toBeLessThanOrEqual(1);
  expect(one.decoders.peak).toBeLessThanOrEqual(2);
  for (const report of [two, one]) {
    const problems = report.entries.flatMap((entry, index) => {
      const asked = turns[index] as Request;
      if (asked.asset === 'video-rotated-90')
        return entry.outcome === 'frame' ? [] : [`request ${index}`];
      const times = frameTimes.get(asked.asset) as number[];
      const expectedFrame = frameAt(times, asked.time as number);
      return videoProblems(entry, expectedFrame, times, `request ${index}`);
    });
    expect(problems).toEqual([]);
    expectNothingHeld(report, 90);
  }
});

test('2 000 seeded scrub requests over two videos keep the statistics bounded, and nothing is left open at the end', async () => {
  test.setTimeout(240_000);
  const random = seeded(7_654_321);
  const requests: { video: VideoFixture; time: number }[] = [];
  let video = VIDEO_AAC;
  let time = 0;
  for (let index = 0; index < 2000; index += 1) {
    if (random() < 0.15) video = random() < 0.5 ? VIDEO_AAC : VIDEO_PLAIN;
    // Mostly small steps either way, as a scrubber moves, and now and then a jump.
    time =
      random() < 0.1
        ? Math.floor(random() * video.duration)
        : Math.max(0, Math.min(video.duration, time + Math.floor((random() - 0.5) * 200_000)));
    requests.push({ video, time });
  }

  const report = await run(
    jobOf(
      VIDEOS.map(({ name }) => name),
      frames(
        requests.map(({ video: asked, time: at }) => ({
          asset: asked.name,
          time: at,
          regions: RING_ONLY,
        })),
      ),
      undefined,
      GUARD_MS,
    ),
    'worker',
  );

  expect(report.entries).toHaveLength(2000);
  const problems = requests.flatMap(({ video: asked, time: at }, index) => {
    const times = frameTimes.get(asked.name) as number[];
    return videoProblems(
      report.entries[index] as Entry,
      frameAt(times, at),
      times,
      `request ${index} (${asked.name} at ${at})`,
    );
  });
  expect(problems.slice(0, 10)).toEqual([]);
  for (const [index, entry] of report.entries.entries()) {
    if (index % 100 !== 99) continue;
    expect(entry.stats.decoders, `decoders after ${index + 1}`).toBeLessThanOrEqual(MAX_DECODERS);
    expect(entry.stats.openReaders, `readers after ${index + 1}`).toBeLessThanOrEqual(MAX_DECODERS);
    expect(entry.stats.cachedBytes, `cached bytes after ${index + 1}`).toBeLessThanOrEqual(
      CACHE_BYTES,
    );
    expect(entry.stats.pending).toBe(0);
    expect(entry.stats.handedOut).toBe(index + 1);
  }
  test.info().annotations.push({ type: 'decoders', description: JSON.stringify(report.decoders) });
  // One overlap with a decoder Mediabunny is still closing, as in the three-video test.
  expect(report.decoders.peak).toBeLessThanOrEqual(MAX_DECODERS + 1);
  expectNothingHeld(report, 2000);
});

test('the page and a worker give the same pixels for videos, photos, and shrunk pictures', async () => {
  const aac = frameTimes.get('video-h264-aac') ?? [];
  const requests: Request[] = [
    { asset: 'video-h264-aac', time: aac[0] as number },
    { asset: 'video-h264-aac', time: aac[37] as number },
    { asset: 'video-h264', time: (frameTimes.get('video-h264') ?? [])[21] as number },
    { asset: 'video-h264', time: 520_000, maxSize: 100 },
    { asset: 'video-rotated-90', time: 0 },
    { asset: 'photo-orientation-6' },
    { asset: 'photo-orientation-7', maxSize: 40 },
    { asset: 'photo-png' },
  ];
  const job = jobOf(
    [
      'video-h264-aac',
      'video-h264',
      'video-rotated-90',
      'photo-orientation-6',
      'photo-orientation-7',
      'photo-png',
    ],
    frames(requests.map((request) => ({ ...request, pixels: true }))),
  );

  const onPage = await run(job, 'page');
  const inWorker = await run(job, 'worker');

  expect(onPage.entries).toHaveLength(8);
  expect(inWorker.entries).toHaveLength(8);
  for (const [index, entry] of onPage.entries.entries()) {
    const frame = entry.frame as FrameReport;
    const other = inWorker.entries[index]?.frame as FrameReport;
    expect([other.width, other.height, other.type], `request ${index}`).toEqual([
      frame.width,
      frame.height,
      frame.type,
    ]);
    expect(other.timestamp).toBe(frame.timestamp);
    expect(Buffer.from(frame.pixels as string, 'base64')).toHaveLength(
      frame.width * frame.height * 4,
    );
    expect(other.pixels === frame.pixels, `pixels of request ${index}`).toBe(true);
  }
  expectNothingHeld(onPage, 8);
  expectNothingHeld(inWorker, 8);
});

// A PNG's CRC-32 of a chunk's type and data.
function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return (crc ^ 0xffffffff) >>> 0;
}

// The PNG with an `eXIf` chunk holding one Orientation entry, put straight after its IHDR chunk.
function pngWithOrientation(png: Uint8Array, orientation: number): Uint8Array {
  const afterHeader = 8 + 25;
  const tiff = [
    0x4d,
    0x4d,
    0x00,
    0x2a,
    0,
    0,
    0,
    8,
    0,
    1,
    0x01,
    0x12,
    0,
    3,
    0,
    0,
    0,
    1,
    0,
    orientation,
    0,
    0,
    0,
    0,
    0,
    0,
  ];
  const typeAndData = new Uint8Array([0x65, 0x58, 0x49, 0x66, ...tiff]);
  const chunk = new Uint8Array(4 + typeAndData.length + 4);
  const view = new DataView(chunk.buffer);
  view.setUint32(0, tiff.length);
  chunk.set(typeAndData, 4);
  view.setUint32(4 + typeAndData.length, crc32(typeAndData));
  const result = new Uint8Array(png.length + chunk.length);
  result.set(png.subarray(0, afterHeader));
  result.set(chunk, afterHeader);
  result.set(png.subarray(afterHeader), afterHeader + chunk.length);
  return result;
}

test('a PNG whose eXIf says orientation 6 is either drawn as stored or refused as an orientation mismatch, never handed out turned', async () => {
  const bytes = Buffer.from(pngWithOrientation(fixtureBytes('photo-png'), 6));
  await store('png-exif-6', bytes, 'photo');

  const report = await run(
    jobOf(['png-exif-6'], frames([{ asset: 'png-exif-6', regions: quadrantRegions(40, 30) }])),
    'worker',
  );

  expect(report.entries).toHaveLength(1);
  const entry = report.entries[0] as Entry;
  test.info().annotations.push({
    type: 'png eXIf',
    description:
      entry.outcome === 'frame'
        ? `Chrome ignored the eXIf orientation: ${entry.frame?.width}x${entry.frame?.height}`
        : `${entry.outcome} ${entry.code ?? ''}; diagnostics ${report.diagnostics.map(({ code }) => code).join(',')}`,
  });
  if (entry.outcome === 'frame') {
    const frame = entry.frame as FrameReport;
    expect([frame.width, frame.height]).toEqual([40, 30]);
    for (const [quadrant, colour] of STORED_QUADRANTS.entries()) {
      expect(
        maxDeviation(frame.regions[quadrant] as Rgb, colour),
        `quadrant ${quadrant}`,
      ).toBeLessThanOrEqual(PNG_TOLERANCE);
    }
  } else {
    expect(entry.outcome).toBe('none');
    expect(report.diagnostics).toEqual([
      { code: 'photo-orientation-mismatch', asset: 'png-exif-6' },
    ]);
  }
  expectNothingHeld(report, entry.outcome === 'frame' ? 1 : 0);
});

test('a phone video decodes as coded, in order, with no rotation or flip of its own', async () => {
  const path = process.env['MOVIEMAKER_PHONE_VIDEO'];
  test.skip(
    path === undefined || path === '',
    'set MOVIEMAKER_PHONE_VIDEO to a local portrait video recorded on a phone',
  );
  test.setTimeout(300_000);
  const bytes = readFileSync(path as string);
  await store('phone-video', bytes, 'video');
  const location = stored.get('phone-video')?.location as string;
  const probed = await page.evaluate(async (at) => {
    const hook = (globalThis as Host).moviemakerPlayground?.media;
    if (hook === undefined) throw new Error('the playground has no media check');
    return hook.probeMedia({ location: at, abort: 'none' }, 'worker');
  }, location);
  const metadata = probed.result.value?.media.metadata as {
    width: number;
    height: number;
    duration: number;
  };
  const times = [
    0,
    Math.floor(metadata.duration / 3),
    Math.floor(metadata.duration / 2),
    metadata.duration - 1,
    0,
  ];

  const report = await run(
    jobOf(['phone-video'], frames(times.map((time) => ({ asset: 'phone-video', time })))),
    'worker',
  );

  expect(report.entries).toHaveLength(5);
  const decoded = report.entries.map((entry) => entry.frame as FrameReport);
  for (const [index, frame] of decoded.entries()) {
    expect([frame.width, frame.height], `request ${index}`).toEqual([
      metadata.width,
      metadata.height,
    ]);
    expect([null, 0], `rotation of request ${index}`).toContain(frame.rotation);
    expect([null, false], `flip of request ${index}`).toContain(frame.flip);
    expect(frame.timestamp as number, `request ${index}`).toBeLessThanOrEqual(
      times[index] as number,
    );
  }
  expect(decoded[0]?.timestamp).toBe(decoded[4]?.timestamp);
  expect(decoded.slice(0, 4).map((frame) => frame.timestamp)).toEqual(
    [...decoded.slice(0, 4)]
      .map((frame) => frame.timestamp)
      .sort((a, b) => (a as number) - (b as number)),
  );
  test.info().annotations.push({
    type: 'phone video',
    description: `${JSON.stringify(metadata)}; frame times ${decoded.map((frame) => frame.timestamp).join(', ')}`,
  });
  expectNothingHeld(report, 5);
});
