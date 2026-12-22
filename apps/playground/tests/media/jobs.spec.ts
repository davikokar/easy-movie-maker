import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { expect, test } from '@playwright/test';
import type { Browser, Page } from '@playwright/test';

import { closePage, openPlayground } from './playground';

type Rgb = readonly [number, number, number];

type Outcome<Output = unknown> =
  | { status: 'done'; output: Output }
  | { status: 'failed'; code: string; message: string }
  | { status: 'cancelled' };

interface ThumbnailOutput {
  location: string;
  width: number;
  height: number;
  cached: boolean;
}

interface ProbedValue {
  fingerprint: string;
  size: number;
  media: { kind: string; metadata: Record<string, unknown> };
  diagnostics: { code: string; message: string }[];
}

type ProbeOutput =
  { ok: true; value: ProbedValue } | { ok: false; failure: { code: string; message: string } };

interface WorkerStats {
  opens: string[];
  openReaders: number;
  peakOpenReaders: number;
  decodersCreated: number;
  peakDecoders: number;
  unhandledRejections: number;
}

interface ImageReport {
  size: number;
  head: number[];
  tail: number[];
  decoded: boolean;
  width: number;
  height: number;
  quadrants: Rgb[];
  ring: Rgb;
}

interface StoredFileInfo {
  name: string;
  size: number;
}

type Priority = 'user' | 'normal' | 'background';

interface ThumbnailInput {
  location: string;
  fingerprint: string;
  media: 'photo' | 'video';
  rotation: number;
  time?: number;
  side: number;
}

// The part of the playground's job hook that code run inside the page calls.
interface PageJobs {
  submit(session: number, kind: string, input: unknown, options?: unknown): number;
  outcome(session: number, job: number): Promise<{ status: string }>;
  cancel(session: number, job: number): void;
  setPriority(session: number, job: number, priority: string): void;
  dispose(session: number): void;
  settledOrder(session: number): number[];
}

interface Host {
  moviemakerPlayground?: unknown;
}

const FIXTURE_FOLDER = resolve(import.meta.dirname, '../../../../packages/media/src/fixtures');
const MODULE_SUFFIX = '.fixture.ts';

const INDEX_NAME = 'index-lru1.json';
const PREPARED_INDEX_NAME = 'index-pcm1.json';
const SIDES = [96, 192, 384] as const;
const BUCKET_MICROS = 100_000;
// The scheduler's default and the cache's, restated from the plan.
const DEFAULT_CONCURRENCY = 2;

// What the generator drew, restated: four quadrants inside a ring, and on a video the ring tells the frame.
const RED: Rgb = [255, 0, 0];
const GREEN: Rgb = [0, 255, 0];
const BLUE: Rgb = [0, 0, 255];
const YELLOW: Rgb = [255, 255, 0];
const CYAN: Rgb = [0, 255, 255];
const STORED_QUADRANTS: readonly Rgb[] = [RED, GREEN, BLUE, YELLOW];

// A thumbnail is a JPEG of a scaled picture, so these are measured on Chrome rather than exact. Ring steps
// are 8 apart per frame and the frames asked for here are 40 or more apart in the ring's red, so a ring
// tolerance of 16 cannot confuse two of them.
// A photo's quadrants stayed within 12.8 (the last test reports the largest).
const PHOTO_QUADRANT_TOLERANCE = 16;
// A video's saturated primaries depend on the decoder's YUV to RGB conversion, which differs by path: with
// hardware decode (Windows) the quadrants stayed within 4.1, with software decode (CI's Linux Chrome, and
// Windows Chrome run with --disable-gpu --disable-accelerated-video-decode) within 16.1, a whole quadrant
// off by 10 to 16 in one channel, at every thumbnail size. A wrong turn or mirror is off by 255.
const VIDEO_QUADRANT_TOLERANCE = 24;
const RING_TOLERANCE = 16;
const SAME_PICTURE_TOLERANCE = 2;

const ringColour = (frame: number): Rgb => [8 * (frame % 32) + 4, 251 - 8 * (frame % 32), 128];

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
// A video turned clockwise by 90 degrees: the stored quadrants as orientation 6 puts them.
const TURNED_90_QUADRANTS = UPRIGHT_QUADRANTS[6] as readonly Rgb[];

// Restated from the plan, not read from the fixtures' `made`: the numbers the generator was asked for.
const VIDEO_CODEC = expect.stringMatching(/^avc1\.42[0-9a-f]{4}$/);
const MP4_VIDEO = { mimeType: 'video/mp4', width: 320, height: 180, videoCodec: VIDEO_CODEC };
const video = (extra: Record<string, unknown>) => ({
  kind: 'video',
  metadata: { ...MP4_VIDEO, ...extra },
});
const photo = (mimeType: string, width: number, height: number, orientation: number) => ({
  kind: 'photo',
  metadata: { mimeType, width, height, orientation },
});

interface ExpectedFixture {
  media: { kind: string; metadata: Record<string, unknown> };
  diagnostics: string[];
}

const EXPECTED: Readonly<Record<string, ExpectedFixture>> = {
  'video-h264-aac': {
    media: video({
      duration: 2_002_000,
      rotation: 0,
      frameRate: { num: 30000, den: 1001 },
      audio: { codec: 'mp4a.40.2', sampleRate: 48000, channels: 2 },
    }),
    diagnostics: [],
  },
  'video-h264': {
    media: video({ duration: 2_000_000, rotation: 0, frameRate: { num: 25, den: 1 } }),
    diagnostics: [],
  },
  'video-rotated-90': {
    media: video({ duration: 1_000_000, rotation: 90, frameRate: { num: 30, den: 1 } }),
    diagnostics: [],
  },
  'video-mirrored': {
    media: video({ duration: 500_000, rotation: 0, frameRate: { num: 30, den: 1 } }),
    diagnostics: ['video-flip-dropped'],
  },
  'video-h264-aac-660hz': {
    media: video({
      duration: 2_002_000,
      rotation: 0,
      frameRate: { num: 30000, den: 1001 },
      audio: { codec: 'mp4a.40.2', sampleRate: 48000, channels: 2 },
    }),
    diagnostics: [],
  },
  'audio-aac': {
    media: {
      kind: 'audio',
      metadata: {
        mimeType: 'audio/mp4',
        duration: expect.any(Number),
        codec: 'mp4a.40.2',
        sampleRate: 44100,
        channels: 1,
      },
    },
    diagnostics: [],
  },
  'audio-aac-stereo-20s': {
    media: {
      kind: 'audio',
      metadata: {
        mimeType: 'audio/mp4',
        duration: expect.any(Number),
        codec: 'mp4a.40.2',
        sampleRate: 44100,
        channels: 2,
      },
    },
    diagnostics: [],
  },
  ...Object.fromEntries(
    [1, 2, 3, 4, 5, 6, 7, 8].map((orientation) => [
      `photo-orientation-${orientation}`,
      { media: photo('image/jpeg', 64, 48, orientation), diagnostics: [] },
    ]),
  ),
  'photo-no-exif': { media: photo('image/jpeg', 48, 64, 1), diagnostics: [] },
  'photo-png': { media: photo('image/png', 40, 30, 1), diagnostics: [] },
};
const FIXTURE_NAMES = Object.keys(EXPECTED);
const EXPECTED_FIXTURE_COUNT = 17;
const ORIENTATIONS = [1, 2, 3, 4, 5, 6, 7, 8] as const;

interface VideoFixture {
  name: string;
  frames: number;
  rateNumerator: number;
  rateDenominator: number;
}
const VIDEO_AAC: VideoFixture = {
  name: 'video-h264-aac',
  frames: 60,
  rateNumerator: 30000,
  rateDenominator: 1001,
};
const VIDEO_PLAIN: VideoFixture = {
  name: 'video-h264',
  frames: 50,
  rateNumerator: 25,
  rateDenominator: 1,
};
const VIDEO_ROTATED: VideoFixture = {
  name: 'video-rotated-90',
  frames: 30,
  rateNumerator: 30,
  rateDenominator: 1,
};

// The presentation times of a video's frames: the rate asked for, rounded to whole microseconds.
const frameTimes = (fixture: VideoFixture): number[] =>
  Array.from({ length: fixture.frames }, (_, frame) =>
    Math.round((frame * fixture.rateDenominator * 1_000_000) / fixture.rateNumerator),
  );

// The frame a thumbnail at `time` shows: the last whose time is at or before its tenth of a second's start.
function thumbnailFrame(fixture: VideoFixture, time: number): number {
  const start = Math.floor(time / BUCKET_MICROS) * BUCKET_MICROS;
  let found = 0;
  frameTimes(fixture).forEach((at, index) => {
    if (at <= start) found = index;
  });
  return found;
}

const entryName = (fingerprint: string, side: number, time?: number): string =>
  time === undefined
    ? `thumb1-${fingerprint}-s${side}.jpg`
    : `thumb1-${fingerprint}-s${side}-t${Math.floor(time / BUCKET_MICROS)}.jpg`;

// The upright size whose longer side is `side`, the picture's own if smaller, the shorter side rounded.
function thumbnailSize(width: number, height: number, side: number): [number, number] {
  const scale = Math.min(1, side / Math.max(width, height));
  return [Math.round(width * scale), Math.round(height * scale)];
}

function fixtureBytes(name: string): Buffer {
  const text = readFileSync(resolve(FIXTURE_FOLDER, `${name}${MODULE_SUFFIX}`), 'utf8');
  const start = text.indexOf("'", text.indexOf('base64:')) + 1;
  return Buffer.from(text.slice(start, text.indexOf("'", start)), 'base64');
}

// Every file here is under 3 MiB, so its fingerprint hashes all of it.
async function fingerprintOf(bytes: Uint8Array): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new Uint8Array(bytes)));
  return `fp1-${bytes.length}-${Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('')}`;
}

// A mulberry32, so every random order and cancel delay is the same on each run.
function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296;
  };
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let value = n;
  for (let bit = 0; bit < 8; bit += 1) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  return value >>> 0;
});

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = (CRC_TABLE[(crc ^ byte) & 0xff] as number) ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function adler32(bytes: Uint8Array): number {
  let a = 1;
  let b = 0;
  for (const byte of bytes) {
    a = (a + byte) % 65521;
    b = (b + a) % 65521;
  }
  return ((b << 16) | a) >>> 0;
}

function pngChunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let index = 0; index < 4; index += 1) out[4 + index] = type.charCodeAt(index);
  out.set(data, 8);
  view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}

// An uncompressed PNG of four flat quadrants, so the spec needs no deflate.
function quadrantPng(width: number, height: number, quadrants: readonly Rgb[]): Uint8Array {
  const rows = new Uint8Array((1 + 3 * width) * height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const colour = quadrants[(y < height / 2 ? 0 : 2) + (x < width / 2 ? 0 : 1)] as Rgb;
      rows.set(colour, y * (1 + 3 * width) + 1 + 3 * x);
    }
  }
  const blocks: number[][] = [[0x78, 0x01]];
  for (let start = 0; start < rows.length; start += 65535) {
    const length = Math.min(65535, rows.length - start);
    const final = start + length >= rows.length ? 1 : 0;
    blocks.push([final, length & 0xff, length >> 8, ~length & 0xff, (~length >> 8) & 0xff]);
    blocks.push(Array.from(rows.subarray(start, start + length)));
  }
  const checksum = adler32(rows);
  blocks.push([
    checksum >>> 24,
    (checksum >>> 16) & 0xff,
    (checksum >>> 8) & 0xff,
    checksum & 0xff,
  ]);
  const header = new Uint8Array(13);
  const headerView = new DataView(header.buffer);
  headerView.setUint32(0, width);
  headerView.setUint32(4, height);
  header.set([8, 2, 0, 0, 0], 8);
  const parts = [
    Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a),
    pngChunk('IHDR', header),
    pngChunk('IDAT', Uint8Array.from(blocks.flat())),
    pngChunk('IEND', new Uint8Array(0)),
  ];
  const png = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) {
    png.set(part, at);
    at += part.length;
  }
  return png;
}

const maxDeviation = (actual: Rgb, expected: Rgb): number =>
  Math.max(...actual.map((value, channel) => Math.abs(value - (expected[channel] as number))));
const show = (colour: Rgb): string => colour.map((value) => value.toFixed(1)).join(',');

// The largest deviation seen from the colours asked for, reported by the last test.
const observed = { quadrants: 0, ring: 0, samePicture: 0 };

// What went wrong on a page the specs did not expect: a console warning or error, an uncaught error.
const pageProblems: string[] = [];

// The cases each group ran, asserted by the last test.
const executed = {
  probe: 0,
  photoOrientations: 0,
  photoOthers: 0,
  videoFrames: 0,
  videoRotated: 0,
  schedulingOrders: 0,
};

interface Lab {
  page: Page;
  locations: Map<string, string>;
  fingerprints: Map<string, string>;
}

async function call<Result>(page: Page, path: string, ...args: unknown[]): Promise<Result> {
  return page.evaluate(
    async ([name, params]) => {
      const parts = name.split('.');
      const method = parts.pop() as string;
      let owner: unknown = (globalThis as Host).moviemakerPlayground;
      for (const part of parts) owner = (owner as Record<string, unknown> | undefined)?.[part];
      const fn = (owner as Record<string, unknown> | undefined)?.[method];
      if (typeof fn !== 'function') throw new Error(`the playground has no ${name}`);
      return fn.apply(owner, params);
    },
    [path, args] as const,
  ) as Promise<Result>;
}

async function waitForHooks(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const hooks = (globalThis as Host).moviemakerPlayground as
      { media?: unknown; jobs?: unknown } | undefined;
    return hooks?.media !== undefined && hooks.jobs !== undefined;
  });
}

async function store(
  lab: Lab,
  name: string,
  bytes: Uint8Array,
  storedAs?: string,
): Promise<string> {
  const location = await call<string>(
    lab.page,
    'media.storeMedia',
    storedAs ?? `${name}.bin`,
    Buffer.from(bytes).toString('base64'),
  );
  lab.locations.set(storedAs ?? name, location);
  lab.fingerprints.set(storedAs ?? name, await fingerprintOf(bytes));
  return location;
}

async function openLab(
  browser: Browser,
  fixtures: readonly string[],
  extra: Readonly<Record<string, Uint8Array>> = {},
): Promise<Lab> {
  const page = await openPlayground(browser, (opened) => {
    opened.on('console', (message) => {
      if (message.location().url.endsWith('/favicon.ico')) return;
      if (message.type() === 'error' || message.type() === 'warning') {
        pageProblems.push(`console ${message.type()}: ${message.text()}`);
      }
    });
    opened.on('pageerror', (error) => pageProblems.push(`pageerror: ${error.message}`));
  });
  try {
    await waitForHooks(page);
    const lab: Lab = { page, locations: new Map(), fingerprints: new Map() };
    for (const name of fixtures) await store(lab, name, fixtureBytes(name));
    for (const [name, bytes] of Object.entries(extra)) await store(lab, name, bytes);
    return lab;
  } catch (error) {
    await closePage(page);
    throw error;
  }
}

// A group's lab is unset when its page never opened.
const closeLab = (lab: Lab | undefined) => closePage(lab?.page);

const loc = (lab: Lab, name: string): string => {
  const location = lab.locations.get(name);
  if (location === undefined) throw new Error(`${name} was not stored`);
  return location;
};
const fp = (lab: Lab, name: string): string => {
  const fingerprint = lab.fingerprints.get(name);
  if (fingerprint === undefined) throw new Error(`${name} was not stored`);
  return fingerprint;
};

const startSession = (
  lab: Lab,
  options: { concurrency?: number; cacheBudgetBytes?: number; readDelayMs?: number } = {},
) => call<number>(lab.page, 'jobs.start', options);
const stopSession = (lab: Lab, session: number) => call<void>(lab.page, 'jobs.stop', session);
const workerStats = (lab: Lab, session: number) =>
  call<WorkerStats>(lab.page, 'jobs.stats', session);

function submitJob(
  lab: Lab,
  session: number,
  kind: 'probe' | 'thumbnail',
  input: unknown,
  priority?: Priority,
): Promise<number> {
  return call<number>(
    lab.page,
    'jobs.submit',
    session,
    kind,
    input,
    priority === undefined ? undefined : { priority },
  );
}

const outcomeOf = <Output>(lab: Lab, session: number, job: number) =>
  call<Outcome<Output>>(lab.page, 'jobs.outcome', session, job);

async function runJob<Output>(
  lab: Lab,
  session: number,
  kind: 'probe' | 'thumbnail',
  input: unknown,
  priority?: Priority,
): Promise<Outcome<Output>> {
  return outcomeOf<Output>(lab, session, await submitJob(lab, session, kind, input, priority));
}

function thumbnailInput(
  lab: Lab,
  name: string,
  side: number,
  options: { time?: number; rotation?: number } = {},
): ThumbnailInput {
  const media = name.startsWith('video') ? 'video' : 'photo';
  return {
    location: loc(lab, name),
    fingerprint: fp(lab, name),
    media,
    rotation: options.rotation ?? 0,
    ...(options.time === undefined ? {} : { time: options.time }),
    side,
  };
}

async function thumbnail(
  lab: Lab,
  session: number,
  input: ThumbnailInput,
): Promise<ThumbnailOutput> {
  const outcome = await runJob<ThumbnailOutput>(lab, session, 'thumbnail', input);
  if (outcome.status !== 'done') throw new Error(`the job ended ${JSON.stringify(outcome)}`);
  return outcome.output;
}

const cacheEntries = async (lab: Lab): Promise<StoredFileInfo[]> =>
  (await call<StoredFileInfo[]>(lab.page, 'jobs.store.list', 'cache'))
    .filter((file) => file.name !== INDEX_NAME)
    .sort((a, b) => (a.name < b.name ? -1 : 1));
const stagedFiles = (lab: Lab) => call<string[]>(lab.page, 'jobs.store.staged');
const cacheLocation = (lab: Lab, name: string) =>
  call<string>(lab.page, 'jobs.store.location', 'cache', name);
const inspect = (lab: Lab, location: string) =>
  call<ImageReport>(lab.page, 'jobs.inspectImage', location);

async function waitFor(condition: () => Promise<boolean>, what: string): Promise<void> {
  const until = Date.now() + 15_000;
  while (Date.now() < until) {
    if (await condition()) return;
    await new Promise((resolveWait) => setTimeout(resolveWait, 20));
  }
  throw new Error(`timed out waiting for ${what}`);
}

async function expectQuiet(lab: Lab, session: number): Promise<void> {
  expect((await workerStats(lab, session)).unhandledRejections).toBe(0);
  expect(await call<string[]>(lab.page, 'jobs.workerErrors', session)).toEqual([]);
}

// The stored thumbnail is a whole JPEG of the size the job reported, with the colours asked for.
async function expectPicture(
  lab: Lab,
  output: ThumbnailOutput,
  expected: {
    name: string;
    width: number;
    height: number;
    quadrants?: readonly Rgb[];
    quadrantTolerance?: number;
    ring?: Rgb;
  },
  label: string,
): Promise<ImageReport> {
  expect(output.location, label).toBe(await cacheLocation(lab, expected.name));
  expect([output.width, output.height], label).toEqual([expected.width, expected.height]);
  const image = await inspect(lab, output.location);
  expect(image.head, `${label}: starts like a JPEG`).toEqual([0xff, 0xd8, 0xff]);
  expect(image.tail, `${label}: ends like a JPEG`).toEqual([0xff, 0xd9]);
  expect(image.decoded, label).toBe(true);
  expect([image.width, image.height], `${label}: decoded size`).toEqual([
    expected.width,
    expected.height,
  ]);
  for (const [quadrant, colour] of (expected.quadrants ?? []).entries()) {
    const actual = image.quadrants[quadrant] as Rgb;
    const deviation = maxDeviation(actual, colour);
    observed.quadrants = Math.max(observed.quadrants, deviation);
    expect(deviation, `${label}: quadrant ${quadrant} is ${show(actual)}`).toBeLessThanOrEqual(
      expected.quadrantTolerance ?? PHOTO_QUADRANT_TOLERANCE,
    );
  }
  if (expected.ring !== undefined) {
    const deviation = maxDeviation(image.ring, expected.ring);
    observed.ring = Math.max(observed.ring, deviation);
    expect(deviation, `${label}: ring is ${show(image.ring)}`).toBeLessThanOrEqual(RING_TOLERANCE);
  }
  return image;
}

test('environment: Chrome, and the tolerances the thumbnail colours rest on', async ({
  browser,
  headless,
}) => {
  test.info().annotations.push({
    type: 'environment',
    description: `Google Chrome ${browser.version()}, ${headless ? 'headless' : 'headed'}; quadrant tolerance ${PHOTO_QUADRANT_TOLERANCE} for photos and ${VIDEO_QUADRANT_TOLERANCE} for video, ring ${RING_TOLERANCE}, same picture ${SAME_PICTURE_TOLERANCE}`,
  });
  expect(browser.version()).not.toBe('');
});

test.describe('probe jobs', () => {
  let lab: Lab;
  let session: number;

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(120_000);
    lab = await openLab(browser, FIXTURE_NAMES);
    session = await startSession(lab);
  });

  test.afterAll(async () => {
    await closeLab(lab);
  });

  for (const name of FIXTURE_NAMES) {
    test(`${name}: the job gives the probe and the fingerprint that the page's own probe gives`, async () => {
      const expected = EXPECTED[name] as ExpectedFixture;
      const bytes = fixtureBytes(name);

      const outcome = await runJob<ProbeOutput>(lab, session, 'probe', {
        location: loc(lab, name),
      });

      expect(outcome.status).toBe('done');
      const result = (outcome as { output: ProbeOutput }).output;
      expect(result.ok, JSON.stringify(result)).toBe(true);
      const value = (result as { value: ProbedValue }).value;
      expect(value.media).toEqual(expected.media);
      expect(value.diagnostics.map((diagnostic) => diagnostic.code)).toEqual(expected.diagnostics);
      expect(value.size).toBe(bytes.length);
      expect(value.fingerprint).toBe(await fingerprintOf(bytes));
      const onThePage = await call<{ result: ProbeOutput }>(
        lab.page,
        'media.probeMedia',
        { location: loc(lab, name), abort: 'none' },
        'page',
      );
      expect(value).toEqual((onThePage.result as { value: ProbedValue }).value);
      executed.probe += 1;
    });
  }

  test('a truncated video or photo and a missing file are a done job whose result is a typed failure', async () => {
    const whole = fixtureBytes('video-h264-aac');
    const cases = [
      { name: 'half-video.bin', bytes: whole.subarray(0, Math.floor(whole.length / 2)) },
      { name: 'kib-video.bin', bytes: whole.subarray(0, 1024) },
      {
        name: 'twelve-bytes-photo.bin',
        bytes: fixtureBytes('photo-orientation-1').subarray(0, 12),
      },
    ];
    const locations = [] as string[];
    for (const { name, bytes } of cases) locations.push(await store(lab, name, bytes));
    locations.push(await cacheLocation(lab, 'thumb1-missing.jpg'));

    for (const location of locations) {
      const outcome = await runJob<ProbeOutput>(lab, session, 'probe', { location });
      expect(outcome.status, location).toBe('done');
      const result = (outcome as { output: ProbeOutput }).output;
      expect(result.ok, location).toBe(false);
    }
    await expectQuiet(lab, session);
  });

  test('a bad input is a failed job with its own code, and the worker goes on', async () => {
    const good = thumbnailInput(lab, 'photo-orientation-1', 96);
    const bad: [string, unknown, unknown][] = [
      ['probe', { location: '' }, 'invalid-input'],
      ['probe', { place: 'x' }, 'invalid-input'],
      ['thumbnail', { ...good, side: 100 }, 'invalid-input'],
      ['thumbnail', { ...good, fingerprint: 'fp1-nonsense' }, 'invalid-input'],
      ['thumbnail', { ...good, media: 'video', rotation: 90 }, 'invalid-input'],
      ['thumbnail', { ...good, media: 'audio' }, 'invalid-input'],
    ];

    for (const [kind, input, code] of bad) {
      const outcome = await runJob(lab, session, kind as 'probe' | 'thumbnail', input);
      expect(outcome, JSON.stringify(input)).toMatchObject({ status: 'failed', code });
    }
    const after = await runJob<ProbeOutput>(lab, session, 'probe', {
      location: loc(lab, 'photo-orientation-1'),
    });
    expect(after.status).toBe('done');
    expect(await cacheEntries(lab)).toEqual([]);
    await expectQuiet(lab, session);
  });

  test('two probes of one location while the first runs are one job: one read, two equal outcomes', async () => {
    const delayed = await startSession(lab, { readDelayMs: 100 });
    const location = loc(lab, 'video-h264');

    const [first, second] = await lab.page.evaluate(
      async ([sessionNumber, target]) => {
        const { jobs } = (globalThis as Host).moviemakerPlayground as { jobs: PageJobs };
        const a = jobs.submit(sessionNumber, 'probe', { location: target });
        const b = jobs.submit(sessionNumber, 'probe', { location: target });
        return Promise.all([jobs.outcome(sessionNumber, a), jobs.outcome(sessionNumber, b)]);
      },
      [delayed, location] as const,
    );

    expect(first).toMatchObject({ status: 'done' });
    expect(second).toEqual(first);
    const stats = await workerStats(lab, delayed);
    expect(stats.opens.filter((opened) => opened === location)).toHaveLength(1);
    await expectQuiet(lab, delayed);
    await stopSession(lab, delayed);
  });

  test('the fixture folder holds exactly the 17 expected modules, and each was probed by a job', async () => {
    expect(FIXTURE_NAMES).toHaveLength(EXPECTED_FIXTURE_COUNT);
    expect(executed.probe).toBe(EXPECTED_FIXTURE_COUNT);
  });
});

test.describe('photo thumbnails', () => {
  let lab: Lab;
  let session: number;
  const BIG = { width: 640, height: 320 };

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(120_000);
    lab = await openLab(
      browser,
      [
        ...ORIENTATIONS.map((orientation) => `photo-orientation-${orientation}`),
        'photo-no-exif',
        'photo-png',
      ],
      { 'big-photo': quadrantPng(BIG.width, BIG.height, STORED_QUADRANTS) },
    );
    session = await startSession(lab);
  });

  test.afterAll(async () => {
    await closeLab(lab);
  });

  for (const orientation of ORIENTATIONS) {
    test(`photo-orientation-${orientation}: at 96, 192, and 384 the thumbnail is upright, whole, and as large as the photo or the side allows`, async () => {
      const name = `photo-orientation-${orientation}`;
      const [width, height] = orientation >= 5 ? [48, 64] : [64, 48];

      for (const side of SIDES) {
        const output = await thumbnail(lab, session, thumbnailInput(lab, name, side));
        expect(output.cached).toBe(false);
        await expectPicture(
          lab,
          output,
          {
            name: entryName(fp(lab, name), side),
            width,
            height,
            quadrants: UPRIGHT_QUADRANTS[orientation] as readonly Rgb[],
            ring: CYAN,
          },
          `${name} at ${side}`,
        );
        executed.photoOrientations += 1;
      }
    });
  }

  test('photo-no-exif and photo-png are as stored, and a photo larger than the side is cut to it with its aspect kept', async () => {
    const cases = [
      { name: 'photo-no-exif', side: 96, width: 48, height: 64 },
      { name: 'photo-png', side: 96, width: 40, height: 30 },
      { name: 'big-photo', side: 96, width: 96, height: 48 },
      { name: 'big-photo', side: 192, width: 192, height: 96 },
      { name: 'big-photo', side: 384, width: 384, height: 192 },
    ];

    for (const { name, side, width, height } of cases) {
      const output = await thumbnail(lab, session, thumbnailInput(lab, name, side));
      expect(output.cached).toBe(false);
      await expectPicture(
        lab,
        output,
        {
          name: entryName(fp(lab, name), side),
          width,
          height,
          quadrants: STORED_QUADRANTS,
        },
        `${name} at ${side}`,
      );
      executed.photoOthers += 1;
    }
    // The helper that sizes the other specs' expectations agrees with these numbers.
    expect(SIDES.map((side) => thumbnailSize(BIG.width, BIG.height, side))).toEqual(
      cases.slice(2).map(({ width, height }) => [width, height]),
    );
    expect((await cacheEntries(lab)).length).toBe(8 * 3 + 2 + 3);
    await expectQuiet(lab, session);
  });
});

test.describe('video thumbnails', () => {
  let lab: Lab;
  let session: number;

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(120_000);
    lab = await openLab(browser, [VIDEO_AAC.name, VIDEO_PLAIN.name, VIDEO_ROTATED.name]);
    session = await startSession(lab);
  });

  test.afterAll(async () => {
    await closeLab(lab);
  });

  for (const fixture of [VIDEO_AAC, VIDEO_PLAIN]) {
    test(`${fixture.name}: the thumbnail at three times shows the frame at its tenth of a second, at 96, 192, and 384`, async () => {
      const times = [0, 1_000_000, 1_900_000];

      for (const time of times) {
        for (const side of SIDES) {
          const output = await thumbnail(
            lab,
            session,
            thumbnailInput(lab, fixture.name, side, { time }),
          );
          const [width, height] = thumbnailSize(320, 180, side);
          expect(output.cached).toBe(false);
          await expectPicture(
            lab,
            output,
            {
              name: entryName(fp(lab, fixture.name), side, time),
              width,
              height,
              quadrants: STORED_QUADRANTS,
              quadrantTolerance: VIDEO_QUADRANT_TOLERANCE,
              ring: ringColour(thumbnailFrame(fixture, time)),
            },
            `${fixture.name} at ${time} µs, side ${side}`,
          );
          executed.videoFrames += 1;
        }
      }
      expect([96, 192, 384].map((side) => thumbnailSize(320, 180, side))).toEqual([
        [96, 54],
        [192, 108],
        [320, 180],
      ]);
    });
  }

  test('video-rotated-90, probed first, comes out upright with the quadrants of a clockwise turn', async () => {
    const probe = await runJob<ProbeOutput>(lab, session, 'probe', {
      location: loc(lab, VIDEO_ROTATED.name),
    });
    const probed = (probe as { output: { value: ProbedValue } }).output.value;
    const rotation = probed.media.metadata['rotation'] as number;
    expect(rotation).toBe(90);

    for (const time of [0, 300_000]) {
      for (const side of SIDES) {
        const output = await thumbnail(
          lab,
          session,
          thumbnailInput(lab, VIDEO_ROTATED.name, side, { time, rotation }),
        );
        const [width, height] = thumbnailSize(180, 320, side);
        expect(output.cached).toBe(false);
        await expectPicture(
          lab,
          output,
          {
            name: entryName(probed.fingerprint, side, time),
            width,
            height,
            quadrants: TURNED_90_QUADRANTS,
            quadrantTolerance: VIDEO_QUADRANT_TOLERANCE,
            ring: ringColour(thumbnailFrame(VIDEO_ROTATED, time)),
          },
          `${VIDEO_ROTATED.name} at ${time} µs, side ${side}`,
        );
        executed.videoRotated += 1;
      }
    }
    expect([96, 192, 384].map((side) => thumbnailSize(180, 320, side))).toEqual([
      [54, 96],
      [108, 192],
      [180, 320],
    ]);
  });

  test('progress is a fraction, strictly increasing, and a job that settled is not reported again', async () => {
    const job = await submitJob(
      lab,
      session,
      'thumbnail',
      thumbnailInput(lab, VIDEO_PLAIN.name, 192, { time: 1_500_000 }),
    );
    expect(await outcomeOf(lab, session, job)).toMatchObject({
      status: 'done',
      output: { cached: false },
    });
    const reported = await call<number[]>(lab.page, 'jobs.progress', session, job);
    await new Promise((resolveWait) => setTimeout(resolveWait, 150));

    expect(reported.length).toBeGreaterThan(0);
    expect(reported.every((fraction) => fraction > 0 && fraction <= 1)).toBe(true);
    expect([...reported].sort((a, b) => a - b)).toEqual(reported);
    expect(new Set(reported).size).toBe(reported.length);
    expect(await call<number[]>(lab.page, 'jobs.progress', session, job)).toEqual(reported);
  });

  test('two times in one tenth of a second are one entry, and the next tenth is another', async () => {
    const first = await thumbnail(
      lab,
      session,
      thumbnailInput(lab, VIDEO_PLAIN.name, 96, { time: 700_000 }),
    );
    const sameTenth = await thumbnail(
      lab,
      session,
      thumbnailInput(lab, VIDEO_PLAIN.name, 96, { time: 799_999 }),
    );
    const nextTenth = await thumbnail(
      lab,
      session,
      thumbnailInput(lab, VIDEO_PLAIN.name, 96, { time: 800_000 }),
    );

    expect(first.cached).toBe(false);
    expect(sameTenth).toEqual({ ...first, cached: true });
    expect(nextTenth.cached).toBe(false);
    expect(nextTenth.location).not.toBe(first.location);
    await expectQuiet(lab, session);
  });
});

test.describe('the cache', () => {
  let lab: Lab;
  let session: number;

  test.beforeEach(async ({ browser }) => {
    test.setTimeout(120_000);
    lab = await openLab(browser, [
      'photo-orientation-6',
      'photo-orientation-1',
      'photo-orientation-2',
      'photo-orientation-3',
      'photo-orientation-4',
      'photo-orientation-5',
      VIDEO_AAC.name,
    ]);
    session = await startSession(lab);
  });

  test.afterEach(async () => {
    await closeLab(lab);
  });

  test('a second identical request is a hit: the same entry, and neither the original nor a decoder is touched', async () => {
    const input = thumbnailInput(lab, VIDEO_AAC.name, 192, { time: 1_000_000 });
    const first = await thumbnail(lab, session, input);
    const before = await workerStats(lab, session);

    const second = await thumbnail(lab, session, input);
    const after = await workerStats(lab, session);

    expect(first.cached).toBe(false);
    expect(second).toEqual({ ...first, cached: true });
    expect(before.decodersCreated).toBeGreaterThan(0);
    expect(after.decodersCreated).toBe(before.decodersCreated);
    expect(after.opens.slice(before.opens.length)).not.toContain(input.location);
    expect(before.opens).toContain(input.location);
    expect(await cacheEntries(lab)).toHaveLength(1);
    await expectQuiet(lab, session);
  });

  test('a photo is a hit too, and the same bytes stored under two locations share one entry', async () => {
    const bytes = fixtureBytes('photo-orientation-6');
    const other = await store(lab, 'second project', bytes, 'second-project-copy.bin');
    const first = thumbnailInput(lab, 'photo-orientation-6', 192);
    const second = { ...first, location: other };

    const made = await thumbnail(lab, session, first);
    const before = await workerStats(lab, session);
    const reused = await thumbnail(lab, session, second);
    const after = await workerStats(lab, session);

    expect(made.cached).toBe(false);
    expect(reused).toEqual({ ...made, cached: true });
    expect(second.fingerprint).toBe(first.fingerprint);
    const opened = after.opens.slice(before.opens.length);
    expect(opened).not.toContain(first.location);
    expect(opened).not.toContain(other);
    expect(await cacheEntries(lab)).toHaveLength(1);
  });

  test('an entry that is not a JPEG, or is a cut JPEG, or is empty, is a miss and is written again', async () => {
    const input = thumbnailInput(lab, 'photo-orientation-1', 96);
    const name = entryName(fp(lab, 'photo-orientation-1'), 96);
    const made = await thumbnail(lab, session, input);
    const good = await inspect(lab, made.location);
    const garbage = Buffer.from(
      Uint8Array.from({ length: 40 }, (_, index) => (index * 7 + 3) & 0xff),
    );
    const cut = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00]);

    for (const [label, bytes] of [
      ['garbage', garbage],
      ['a cut JPEG', cut],
      ['an empty file', Buffer.alloc(0)],
    ] as const) {
      await call(lab.page, 'jobs.store.write', 'cache', name, bytes.toString('base64'));
      expect((await cacheEntries(lab))[0]?.size, label).toBe(bytes.length);

      const redone = await thumbnail(lab, session, input);

      expect(redone.cached, label).toBe(false);
      const picture = await inspect(lab, redone.location);
      expect(picture.size, label).toBe(good.size);
      expect(picture.decoded, label).toBe(true);
      expect(picture.head, label).toEqual([0xff, 0xd8, 0xff]);
    }
    const hit = await thumbnail(lab, session, input);
    expect(hit.cached).toBe(true);
    expect(await cacheEntries(lab)).toHaveLength(1);
    await expectQuiet(lab, session);
  });

  test('disposing the job worker writes the recency index of both caches, thumbnail and prepared audio, which were not on disk before', async () => {
    const tone = await store(lab, 'audio-aac', fixtureBytes('audio-aac'));
    const made = await thumbnail(lab, session, thumbnailInput(lab, 'photo-orientation-1', 96));
    const preparation = await call<{ hasAudio: boolean; job?: number }>(
      lab.page,
      'jobs.prepareAudio',
      session,
      tone,
    );
    expect(preparation.hasAudio).toBe(true);
    expect((await outcomeOf(lab, session, preparation.job as number)).status).toBe('done');
    const names = async () =>
      (await call<StoredFileInfo[]>(lab.page, 'jobs.store.list', 'cache')).map((file) => file.name);
    const before = await names();
    expect(before.filter((name) => name.startsWith('pcm1-')).length, 'a prepared file').toBe(1);
    expect(before).not.toContain(INDEX_NAME);
    expect(before).not.toContain(PREPARED_INDEX_NAME);

    await call<void>(lab.page, 'jobs.dispose', session);
    await waitFor(async () => {
      const now = await names();
      return now.includes(INDEX_NAME) && now.includes(PREPARED_INDEX_NAME);
    }, 'both recency indexes to be written');

    const indexText = async (name: string) =>
      Buffer.from(
        await call<string>(lab.page, 'jobs.store.read', 'cache', name),
        'base64',
      ).toString('utf8');
    test.info().annotations.push({
      type: 'indexes',
      description: JSON.stringify({
        thumbnail: await indexText(INDEX_NAME),
        prepared: await indexText(PREPARED_INDEX_NAME),
      }),
    });
    expect(await indexText(INDEX_NAME)).toContain(made.location.split('/').pop() as string);
    await expectQuiet(lab, session);
  });

  test('the cache survives a reload of the page: the next page, with a new worker, hits', async () => {
    const input = thumbnailInput(lab, 'photo-orientation-6', 384);
    const made = await thumbnail(lab, session, input);
    expect(made.cached).toBe(false);

    await lab.page.reload();
    await waitForHooks(lab.page);
    const next = await startSession(lab);
    const again = await thumbnail(lab, next, input);

    expect(again).toEqual({ ...made, cached: true });
    expect((await workerStats(lab, next)).opens).not.toContain(input.location);
    expect(await cacheEntries(lab)).toHaveLength(1);
  });

  test('deleting the cache area loses no project data, and the next job makes the same picture again', async () => {
    const project = Buffer.from('{"schemaVersion":1,"note":"a project file stands in here"}');
    const recovery = Buffer.from(Uint8Array.from({ length: 300 }, (_, index) => index & 0xff));
    await call(lab.page, 'jobs.store.write', 'data', 'project.mmproj', project.toString('base64'));
    await call(
      lab.page,
      'jobs.store.write',
      'recovery',
      'recovery.bin',
      recovery.toString('base64'),
    );
    const input = thumbnailInput(lab, VIDEO_AAC.name, 192, { time: 1_000_000 });
    const made = await thumbnail(lab, session, input);
    const before = await inspect(lab, made.location);
    expect(await cacheEntries(lab)).toHaveLength(1);

    await call(lab.page, 'jobs.store.removeArea', 'cache');

    expect(await cacheEntries(lab)).toEqual([]);
    expect(await call<string>(lab.page, 'jobs.store.read', 'data', 'project.mmproj')).toBe(
      project.toString('base64'),
    );
    expect(await call<string>(lab.page, 'jobs.store.read', 'recovery', 'recovery.bin')).toBe(
      recovery.toString('base64'),
    );
    const again = await thumbnail(lab, session, input);
    expect(again.cached).toBe(false);
    expect([again.width, again.height, again.location]).toEqual([
      made.width,
      made.height,
      made.location,
    ]);
    const after = await inspect(lab, again.location);
    for (const [quadrant, colour] of before.quadrants.entries()) {
      const deviation = maxDeviation(after.quadrants[quadrant] as Rgb, colour);
      observed.samePicture = Math.max(observed.samePicture, deviation);
      expect(deviation, `quadrant ${quadrant}`).toBeLessThanOrEqual(SAME_PICTURE_TOLERANCE);
    }
    expect(maxDeviation(after.ring, before.ring)).toBeLessThanOrEqual(SAME_PICTURE_TOLERANCE);
    expect((await thumbnail(lab, session, input)).cached).toBe(true);
    await expectQuiet(lab, session);
  });

  test('with a small budget the cache stays within it and evicts the least recently used first', async () => {
    const names = [1, 2, 3, 4, 5, 6].map((orientation) => `photo-orientation-${orientation}`);
    const request = (name: string) => thumbnailInput(lab, name, 96);
    const nameOf = (name: string) => entryName(fp(lab, name), 96);

    // The sizes the entries have, made once with no budget to speak of.
    const sizes = new Map<string, number>();
    for (const name of names) await thumbnail(lab, session, request(name));
    for (const entry of await cacheEntries(lab)) sizes.set(entry.name, entry.size);
    expect(sizes.size).toBe(names.length);
    await call(lab.page, 'jobs.store.removeArea', 'cache');
    await stopSession(lab, session);
    const total = [...sizes.values()].reduce((sum, size) => sum + size, 0);
    const budget = Math.round((total / names.length) * 3.5);
    const small = await startSession(lab, { cacheBudgetBytes: budget });

    // The rule: after a put over the budget, delete the least recently used until the total is at most 90 %
    // of it, never the entry just written or the last one returned.
    const present = new Map<string, number>();
    let order: string[] = [];
    let lastReturned: string | undefined;
    let evictions = 0;
    const steps = [0, 1, 2, 0, 3, 4, 5, 4, 1, 3, 0];
    for (const step of steps) {
      const name = names[step] as string;
      const key = nameOf(name);
      const hit = present.has(key);
      if (hit) {
        order = [...order.filter((entry) => entry !== key), key];
        lastReturned = key;
      } else {
        present.set(key, sizes.get(key) as number);
        order = [...order.filter((entry) => entry !== key), key];
        let sum = [...present.values()].reduce((all, size) => all + size, 0);
        if (sum > budget) {
          for (const candidate of [...order]) {
            if (sum <= Math.floor(budget * 0.9)) break;
            if (candidate === key || candidate === lastReturned) continue;
            present.delete(candidate);
            order = order.filter((entry) => entry !== candidate);
            sum -= sizes.get(candidate) as number;
            evictions += 1;
          }
        }
      }

      const output = await thumbnail(lab, small, request(name));

      expect(output.cached, `step ${step}`).toBe(hit);
      const listed = await cacheEntries(lab);
      expect(
        listed.map((entry) => entry.name),
        `after ${name}`,
      ).toEqual([...present.keys()].sort());
      expect(listed.reduce((all, entry) => all + entry.size, 0)).toBeLessThanOrEqual(budget);
    }
    expect(evictions).toBeGreaterThanOrEqual(4);
    await expectQuiet(lab, small);
  });
});

test.describe('scheduling', () => {
  let lab: Lab;
  const COPIES = 8;
  const copy = (index: number) => `copy-${index}.bin`;

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(120_000);
    lab = await openLab(
      browser,
      ORIENTATIONS.map((orientation) => `photo-orientation-${orientation}`),
    );
    for (let index = 0; index < COPIES; index += 1) {
      await store(lab, copy(index), fixtureBytes('photo-orientation-1'), copy(index));
    }
  });

  test.beforeEach(async () => {
    await call(lab.page, 'jobs.store.removeArea', 'cache');
  });

  test.afterAll(async () => {
    await closeLab(lab);
  });

  // Submits every job in one go, so that none is queued behind a job that has already finished.
  async function submitAll(
    session: number,
    jobs: readonly { name: string; priority: Priority }[],
    changes: readonly { job: number; priority: Priority }[] = [],
  ): Promise<number[]> {
    const locations = jobs.map(({ name }) => loc(lab, name));
    return lab.page.evaluate(
      async ([sessionNumber, targets, priorities, followUps]) => {
        const { jobs: hook } = (globalThis as Host).moviemakerPlayground as { jobs: PageJobs };
        const numbers = targets.map((location, index) =>
          hook.submit(sessionNumber, 'probe', { location }, { priority: priorities[index] }),
        );
        for (const { job, priority } of followUps) {
          hook.setPriority(sessionNumber, numbers[job] as number, priority);
        }
        await Promise.all(numbers.map((number) => hook.outcome(sessionNumber, number)));
        return numbers;
      },
      [session, locations, jobs.map(({ priority }) => priority), changes] as const,
    );
  }

  const startedOrder = async (session: number): Promise<string[]> =>
    (await workerStats(lab, session)).opens;

  test('with one slot, a user job overtakes the queued normal and background jobs, and a normal one the background', async () => {
    const session = await startSession(lab, { concurrency: 1, readDelayMs: 150 });
    const jobs = [
      { name: copy(0), priority: 'normal' as const },
      { name: copy(1), priority: 'background' as const },
      { name: copy(2), priority: 'background' as const },
      { name: copy(3), priority: 'normal' as const },
      { name: copy(4), priority: 'user' as const },
    ];

    const numbers = await submitAll(session, jobs);

    expect(await startedOrder(session)).toEqual(
      [0, 4, 3, 1, 2].map((index) => loc(lab, copy(index))),
    );
    expect(await call<number[]>(lab.page, 'jobs.settledOrder', session)).toEqual(
      [0, 4, 3, 1, 2].map((index) => numbers[index]),
    );
    await expectQuiet(lab, session);
    await stopSession(lab, session);
    executed.schedulingOrders += 1;
  });

  test('raising a queued background job to user puts it first in the queue, and lowering a user job puts it last', async () => {
    const session = await startSession(lab, { concurrency: 1, readDelayMs: 150 });
    const jobs = [
      { name: copy(0), priority: 'normal' as const },
      { name: copy(1), priority: 'background' as const },
      { name: copy(2), priority: 'background' as const },
      { name: copy(3), priority: 'background' as const },
      { name: copy(4), priority: 'user' as const },
    ];

    await submitAll(session, jobs, [
      { job: 3, priority: 'user' },
      { job: 4, priority: 'background' },
    ]);

    // Job 3 is raised past the others; job 4 is lowered behind jobs 1 and 2, which came before it.
    expect(await startedOrder(session)).toEqual(
      [0, 3, 1, 2, 4].map((index) => loc(lab, copy(index))),
    );
    await expectQuiet(lab, session);
    await stopSession(lab, session);
    executed.schedulingOrders += 1;
  });

  for (const limit of [1, 2, 3, undefined]) {
    test(`with ${limit === undefined ? 'the default' : `a limit of ${limit}`}, no more jobs run at once than that, and that many do when enough are queued`, async () => {
      const expected = limit ?? DEFAULT_CONCURRENCY;
      const session = await startSession(lab, {
        ...(limit === undefined ? {} : { concurrency: limit }),
        readDelayMs: 60,
      });
      const jobs = Array.from({ length: COPIES }, (_, index) => ({
        name: copy(index),
        priority: 'normal' as const,
      }));

      await submitAll(session, jobs);

      const stats = await workerStats(lab, session);
      expect(stats.peakOpenReaders).toBe(expected);
      expect(stats.openReaders).toBe(0);
      expect(stats.opens).toHaveLength(COPIES);
      await expectQuiet(lab, session);
      await stopSession(lab, session);
    });
  }

  test('a queued job cancelled never starts, and a running one cancelled leaves no entry and no staged file', async () => {
    const session = await startSession(lab, { concurrency: 1, readDelayMs: 200 });
    const first = thumbnailInput(lab, 'photo-orientation-1', 96);
    const queued = thumbnailInput(lab, 'photo-orientation-6', 96);

    const [cancelled, running] = await lab.page.evaluate(
      async ([sessionNumber, a, b]) => {
        const { jobs: hook } = (globalThis as Host).moviemakerPlayground as { jobs: PageJobs };
        const one = hook.submit(sessionNumber, 'thumbnail', a);
        const two = hook.submit(sessionNumber, 'thumbnail', b);
        hook.cancel(sessionNumber, two);
        return [await hook.outcome(sessionNumber, two), one];
      },
      [session, first, queued] as const,
    );

    expect(cancelled).toEqual({ status: 'cancelled' });
    expect(await outcomeOf(lab, session, running as number)).toMatchObject({
      status: 'done',
      output: { cached: false },
    });
    const opens = (await workerStats(lab, session)).opens;
    expect(opens).not.toContain(queued.location);
    expect((await cacheEntries(lab)).map((entry) => entry.name)).toEqual([
      entryName(fp(lab, 'photo-orientation-1'), 96),
    ]);

    // Now a job that is running: cancelled while its first read waits.
    const second = thumbnailInput(lab, 'photo-orientation-6', 192);
    const job = await submitJob(lab, session, 'thumbnail', second);
    await waitFor(
      async () => (await workerStats(lab, session)).opens.includes(second.location),
      'the job to open its photo',
    );
    await call(lab.page, 'jobs.cancel', session, job);

    expect(await outcomeOf(lab, session, job)).toEqual({ status: 'cancelled' });
    expect((await cacheEntries(lab)).map((entry) => entry.name)).toEqual([
      entryName(fp(lab, 'photo-orientation-1'), 96),
    ]);
    expect(await stagedFiles(lab)).toEqual([]);
    expect((await workerStats(lab, session)).openReaders).toBe(0);
    await expectQuiet(lab, session);
    await stopSession(lab, session);
  });

  test('20 jobs cancelled after seeded delays leave only whole entries of the size asked for, and no staged file', async () => {
    const random = seeded(20261208);
    const session = await startSession(lab, { concurrency: 2, readDelayMs: 10 });
    const inputs: { input: ThumbnailInput; size: [number, number] }[] = [];
    for (let index = 0; index < 20; index += 1) {
      const orientation = (index % 8) + 1;
      const side = SIDES[Math.floor(index / 8)] as number;
      const name = `photo-orientation-${orientation}`;
      // The photos are no larger than the smallest side, so a thumbnail is the photo's own size.
      const size: [number, number] = orientation >= 5 ? [48, 64] : [64, 48];
      inputs.push({ input: thumbnailInput(lab, name, side), size });
    }
    const delays = inputs.map(() => Math.floor(random() * 120));

    const outcomes = await lab.page.evaluate(
      async ([sessionNumber, thumbnails, after]) => {
        const { jobs: hook } = (globalThis as Host).moviemakerPlayground as { jobs: PageJobs };
        const numbers = thumbnails.map((input) => hook.submit(sessionNumber, 'thumbnail', input));
        numbers.forEach((number, index) =>
          setTimeout(() => hook.cancel(sessionNumber, number), after[index]),
        );
        return Promise.all(numbers.map((number) => hook.outcome(sessionNumber, number)));
      },
      [session, inputs.map(({ input }) => input), delays] as const,
    );

    expect(outcomes).toHaveLength(20);
    const statuses = outcomes.map((outcome) => outcome.status);
    expect(statuses.filter((status) => status !== 'done' && status !== 'cancelled')).toEqual([]);
    expect(statuses).toContain('cancelled');
    const entries = await cacheEntries(lab);
    const known = new Map(
      inputs.map(({ input, size }) => [entryName(input.fingerprint, input.side), size]),
    );
    for (const entry of entries) {
      const size = known.get(entry.name);
      expect(size, entry.name).toBeDefined();
      const picture = await inspect(lab, await cacheLocation(lab, entry.name));
      expect([picture.head, picture.tail, picture.decoded], entry.name).toEqual([
        [0xff, 0xd8, 0xff],
        [0xff, 0xd9],
        true,
      ]);
      expect([picture.width, picture.height], entry.name).toEqual(size);
      expect(picture.size).toBe(entry.size);
    }
    // Every job that was done has its entry.
    const doneNames = inputs.flatMap(({ input }, index) =>
      outcomes[index]?.status === 'done' ? [entryName(input.fingerprint, input.side)] : [],
    );
    expect(entries.map((entry) => entry.name)).toEqual(expect.arrayContaining(doneNames));
    expect(await stagedFiles(lab)).toEqual([]);
    expect((await workerStats(lab, session)).openReaders).toBe(0);
    await expectQuiet(lab, session);
    await stopSession(lab, session);
  });

  test('disposing the client settles every job as cancelled, a later submit too, and nothing is left behind', async () => {
    const session = await startSession(lab, { concurrency: 1, readDelayMs: 100 });
    const distinct = ['photo-orientation-1', 'photo-orientation-6'].flatMap((name) =>
      SIDES.map((side) => thumbnailInput(lab, name, side)),
    );

    const outcomes = await lab.page.evaluate(
      async ([sessionNumber, thumbnails]) => {
        const { jobs: hook } = (globalThis as Host).moviemakerPlayground as { jobs: PageJobs };
        const numbers = thumbnails.map((input) => hook.submit(sessionNumber, 'thumbnail', input));
        hook.dispose(sessionNumber);
        const settled = await Promise.all(
          numbers.map((number) => hook.outcome(sessionNumber, number)),
        );
        const later = hook.submit(sessionNumber, 'thumbnail', thumbnails[0]);
        return {
          settled,
          later: await hook.outcome(sessionNumber, later),
          order: hook.settledOrder(sessionNumber),
        };
      },
      [session, distinct] as const,
    );

    expect(outcomes.settled).toEqual(distinct.map(() => ({ status: 'cancelled' })));
    expect(outcomes.later).toEqual({ status: 'cancelled' });
    expect(outcomes.order).toHaveLength(distinct.length + 1);
    await waitFor(
      async () => (await workerStats(lab, session)).openReaders === 0,
      'the worker to close its readers',
    );
    // The worker may still be finishing the aborted job's wait; give its last read time to end.
    await new Promise((resolveWait) => setTimeout(resolveWait, 400));
    expect(await cacheEntries(lab)).toEqual([]);
    expect(await stagedFiles(lab)).toEqual([]);
    await expectQuiet(lab, session);
    await stopSession(lab, session);
  });
});

test('the groups ran every case, and no page raised an error or a console warning', () => {
  expect(executed).toEqual({
    probe: 17,
    photoOrientations: 24,
    photoOthers: 5,
    videoFrames: 18,
    videoRotated: 6,
    schedulingOrders: 2,
  });
  test.info().annotations.push({
    type: 'measured',
    description: `largest deviation from the colours asked for: quadrants ${observed.quadrants.toFixed(1)}, ring ${observed.ring.toFixed(1)}, same picture after the cache was deleted ${observed.samePicture.toFixed(1)}`,
  });
  expect(pageProblems).toEqual([]);
});
