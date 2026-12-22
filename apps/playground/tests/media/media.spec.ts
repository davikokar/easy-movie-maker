import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

import { closePage, openPlayground } from './playground';

type Where = 'page' | 'worker';
type AbortMode = 'none' | 'before' | 'during';

interface ProbedValue {
  fingerprint: string;
  size: number;
  media: { kind: string; metadata: Record<string, unknown> };
  diagnostics: { code: string; message: string }[];
}

interface ProbeOutcome {
  result:
    | { ok: true; value: ProbedValue }
    | { ok: false; failure: { code: string; message: string; readFailure?: { code: string } } };
  opens: number;
  closes: number;
  bytesRead: number;
}

interface TurnReport {
  elementWidth: number;
  elementHeight: number;
  decodedWidth: number;
  decodedHeight: number;
  elementQuadrants: Record<Corner, readonly [number, number, number]>;
  clockwiseDifference: number | null;
  counterClockwiseDifference: number | null;
}

type Corner = 'topLeft' | 'topRight' | 'bottomLeft' | 'bottomRight';

interface MediaHook {
  storeMedia(name: string, base64: string, paddedTo?: number): Promise<string>;
  probeMedia(request: { location: string; abort: AbortMode }, where: Where): Promise<ProbeOutcome>;
  checkVideoTurn(base64: string, rotation: number): Promise<TurnReport>;
  canDecode(codec: string, width: number, height: number): Promise<boolean>;
}

interface Host {
  moviemakerPlayground?: { media?: MediaHook };
}

const FIXTURE_FOLDER = resolve(import.meta.dirname, '../../../../packages/media/src/fixtures');
const MODULE_SUFFIX = '.fixture.ts';
const MIB = 1_048_576;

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

function fixtureBytes(name: string): Buffer {
  const text = readFileSync(resolve(FIXTURE_FOLDER, `${name}${MODULE_SUFFIX}`), 'utf8');
  const start = text.indexOf("'", text.indexOf('base64:')) + 1;
  return Buffer.from(text.slice(start, text.indexOf("'", start)), 'base64');
}

const base64Of = (bytes: Uint8Array): string => Buffer.from(bytes).toString('base64');

// The sampled bytes of a fingerprint, restated: the first, middle, and last mebibyte, each byte once.
async function expectedFingerprint(bytes: Uint8Array): Promise<string> {
  const size = bytes.length;
  const sampled =
    size <= 3 * MIB
      ? [bytes]
      : [
          bytes.subarray(0, MIB),
          bytes.subarray(Math.floor((size - MIB) / 2), Math.floor((size - MIB) / 2) + MIB),
          bytes.subarray(size - MIB),
        ];
  const joined = new Uint8Array(sampled.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of sampled) {
    joined.set(part, at);
    at += part.length;
  }
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', joined));
  return `fp1-${size}-${Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('')}`;
}

// The padding the page appends after a file's own bytes.
function padded(bytes: Uint8Array, length: number): Uint8Array {
  const out = new Uint8Array(length);
  out.set(bytes);
  for (let index = bytes.length; index < length; index += 1) {
    out[index] = (index * 31 + (index >>> 13)) & 0xff;
  }
  return out;
}

let page: Page;
const locations = new Map<string, string>();

async function storeMedia(name: string, bytes: Uint8Array, paddedTo?: number): Promise<string> {
  const base64 = base64Of(bytes);
  const location = await page.evaluate(
    async ([storeName, data, length]) => {
      const hook = (globalThis as Host).moviemakerPlayground?.media;
      if (hook === undefined) throw new Error('the playground has no media check');
      return hook.storeMedia(storeName, data, length);
    },
    [name, base64, paddedTo] as const,
  );
  locations.set(name, location);
  return location;
}

function probe(where: Where, location: string, abort: AbortMode = 'none'): Promise<ProbeOutcome> {
  return page.evaluate(
    async ([at, target, mode]) => {
      const hook = (globalThis as Host).moviemakerPlayground?.media;
      if (hook === undefined) throw new Error('the playground has no media check');
      return hook.probeMedia({ location: target, abort: mode }, at);
    },
    [where, location, abort] as const,
  );
}

function checkTurn(bytes: Uint8Array, rotation: number): Promise<TurnReport> {
  return page.evaluate(
    async ([data, turn]) => {
      const hook = (globalThis as Host).moviemakerPlayground?.media;
      if (hook === undefined) throw new Error('the playground has no media check');
      return hook.checkVideoTurn(data, turn);
    },
    [base64Of(bytes), rotation] as const,
  );
}

function valueOf(outcome: ProbeOutcome): ProbedValue {
  if (!outcome.result.ok) {
    throw new Error(
      `expected a value, got ${outcome.result.failure.code}: ${outcome.result.failure.message}`,
    );
  }
  return outcome.result.value;
}

function failureOf(outcome: ProbeOutcome) {
  if (outcome.result.ok) throw new Error('expected a failure');
  return outcome.result.failure;
}

const probed = new Map<string, Record<Where, ProbeOutcome>>();

test.beforeAll(async ({ browser }) => {
  test.setTimeout(180_000);
  page = await openPlayground(browser);
  await page.waitForFunction(() => (globalThis as Host).moviemakerPlayground?.media !== undefined);
  for (const name of FIXTURE_NAMES) {
    const location = await storeMedia(`${name}.bin`, fixtureBytes(name));
    probed.set(name, {
      page: await probe('page', location),
      worker: await probe('worker', location),
    });
  }
});

test.afterAll(async () => {
  await closePage(page as Page | undefined);
});

test('the fixture folder holds exactly the 17 expected modules, and each was probed on the page and in a worker', () => {
  const modules = readdirSync(FIXTURE_FOLDER)
    .filter((file) => file.endsWith(MODULE_SUFFIX))
    .map((file) => file.slice(0, -MODULE_SUFFIX.length))
    .sort();
  expect(FIXTURE_NAMES).toHaveLength(EXPECTED_FIXTURE_COUNT);
  expect(modules).toEqual([...FIXTURE_NAMES].sort());
  expect(probed.size).toBe(EXPECTED_FIXTURE_COUNT);
});

test('environment: Chrome, and whether it decodes the fixtures’ H.264', async ({
  browser,
  headless,
}) => {
  const decodes = await page.evaluate(async () => {
    const hook = (globalThis as Host).moviemakerPlayground?.media;
    return hook?.canDecode('avc1.42001f', 320, 180) ?? null;
  });
  test.info().annotations.push({
    type: 'environment',
    description: `Google Chrome ${browser.version()}, ${headless ? 'headless' : 'headed'}; VideoDecoder avc1.42001f 320x180 supported: ${String(decodes)}`,
  });
  expect(typeof decodes).toBe('boolean');
});

for (const name of FIXTURE_NAMES) {
  test(`${name}: the page and a worker probe it to the expected result, and the fingerprint is that of its bytes`, async () => {
    const both = probed.get(name);
    if (both === undefined) throw new Error(`${name} was not probed`);
    const expected = EXPECTED[name];
    if (expected === undefined) throw new Error(`${name} has no expectation`);
    const bytes = fixtureBytes(name);

    for (const where of ['worker', 'page'] as const) {
      const outcome = both[where];
      const value = valueOf(outcome);
      expect(value.media, `${where}: ${name}`).toEqual(expected.media);
      expect(value.diagnostics.map((diagnostic) => diagnostic.code)).toEqual(expected.diagnostics);
      expect(value.size).toBe(bytes.length);
      expect(value.fingerprint).toBe(await expectedFingerprint(bytes));
      expect(outcome.opens).toBe(1);
      expect(outcome.closes).toBe(1);
    }
    expect(valueOf(both.page)).toEqual(valueOf(both.worker));
    if (name === 'audio-aac') {
      const duration = valueOf(both.worker).media.metadata['duration'] as number;
      expect(Math.abs(duration - 1_000_000)).toBeLessThan(100_000);
    }
  });
}

test('the eight EXIF orientations probe as the eight orientations that were written', () => {
  const orientations = [1, 2, 3, 4, 5, 6, 7, 8].map(
    (orientation) =>
      valueOf(probed.get(`photo-orientation-${orientation}`)?.worker as ProbeOutcome).media
        .metadata['orientation'],
  );
  expect(orientations).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
});

test('a photo with 8 MiB behind its header is fingerprinted from its first, middle, and last mebibyte and read no further', async () => {
  const size = 8 * MIB + 13;
  const bytes = padded(fixtureBytes('photo-orientation-6'), size);
  const location = await storeMedia('padded-photo.bin', fixtureBytes('photo-orientation-6'), size);
  const expected = await expectedFingerprint(bytes);

  const outcomes = { page: await probe('page', location), worker: await probe('worker', location) };

  for (const where of ['page', 'worker'] as const) {
    const value = valueOf(outcomes[where]);
    expect(value.size).toBe(size);
    expect(value.fingerprint, where).toBe(expected);
    expect(value.media.metadata['orientation']).toBe(6);
    expect(outcomes[where].bytesRead, where).toBeGreaterThanOrEqual(3 * MIB);
    expect(outcomes[where].bytesRead, where).toBeLessThanOrEqual(3 * MIB + MIB);
    expect(outcomes[where].closes).toBe(1);
  }
});

test('a truncated video or photo is a typed failure on the page and in a worker, never a throw', async () => {
  const whole = fixtureBytes('video-h264-aac');
  const cases = [
    { name: 'half-video.bin', bytes: whole.subarray(0, Math.floor(whole.length / 2)) },
    { name: 'kib-video.bin', bytes: whole.subarray(0, 1024) },
    { name: 'twelve-bytes-photo.bin', bytes: fixtureBytes('photo-orientation-1').subarray(0, 12) },
  ];
  for (const { name, bytes } of cases) {
    const location = await storeMedia(name, bytes);
    const outcomes = {
      page: await probe('page', location),
      worker: await probe('worker', location),
    };
    for (const where of ['page', 'worker'] as const) {
      const failure = failureOf(outcomes[where]);
      expect(['invalid-media', 'unsupported-media'], `${where}: ${name}`).toContain(failure.code);
      expect(outcomes[where].opens).toBe(1);
      expect(outcomes[where].closes).toBe(1);
    }
    expect(failureOf(outcomes.page).code).toBe(failureOf(outcomes.worker).code);
  }
});

test('a location with no file is read-failed with not-found, on the page and in a worker', async () => {
  for (const where of ['page', 'worker'] as const) {
    const failure = failureOf(await probe(where, 'opfs:data/missing.bin'));
    expect(failure.code).toBe('read-failed');
    expect(failure.readFailure?.code).toBe('not-found');
  }
});

test('an abort before the probe reads nothing, and one during it resolves aborted with the reader closed', async () => {
  for (const name of ['video-h264-aac', 'photo-orientation-3']) {
    const location = locations.get(`${name}.bin`) ?? '';
    for (const where of ['page', 'worker'] as const) {
      const before = await probe(where, location, 'before');
      expect(failureOf(before).code, `${where}: ${name} before`).toBe('aborted');
      expect(before.bytesRead).toBe(0);
      expect(before.closes).toBe(before.opens);

      const during = await probe(where, location, 'during');
      expect(failureOf(during).code, `${where}: ${name} during`).toBe('aborted');
      expect(during.opens).toBe(1);
      expect(during.closes).toBe(1);
    }
  }
});

// Where a clockwise quarter turn puts the four colours of the generated picture, restated here:
// red, green, blue, and yellow start at its top-left, top-right, bottom-left, and bottom-right.
const COLOURS: Record<string, readonly number[]> = {
  red: [255, 0, 0],
  green: [0, 255, 0],
  blue: [0, 0, 255],
  yellow: [255, 255, 0],
} as const;
const AFTER_A_CLOCKWISE_QUARTER_TURN: Record<Corner, keyof typeof COLOURS> = {
  topLeft: 'blue',
  topRight: 'red',
  bottomRight: 'green',
  bottomLeft: 'yellow',
};

function nearestColour(rgb: readonly [number, number, number]): string {
  let best = '';
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const [name, colour] of Object.entries(COLOURS)) {
    const distance = colour.reduce(
      (sum, channel, index) => sum + Math.abs(channel - (rgb[index] ?? 0)),
      0,
    );
    if (distance < bestDistance) [best, bestDistance] = [name, distance];
  }
  return bestDistance < 120 ? best : `no colour near ${rgb.join(',')}`;
}

test('Chrome draws video-rotated-90 turned clockwise by the 90 the probe reports: size, quadrant colours, and pixels', async () => {
  const outcome = probed.get('video-rotated-90')?.worker as ProbeOutcome;
  const rotation = valueOf(outcome).media.metadata['rotation'];
  expect(rotation).toBe(90);

  const report = await checkTurn(fixtureBytes('video-rotated-90'), rotation as number);

  expect([report.decodedWidth, report.decodedHeight]).toEqual([320, 180]);
  expect([report.elementWidth, report.elementHeight]).toEqual([180, 320]);
  const seen = Object.fromEntries(
    Object.entries(report.elementQuadrants).map(([corner, rgb]) => [corner, nearestColour(rgb)]),
  );
  expect(seen).toEqual(AFTER_A_CLOCKWISE_QUARTER_TURN);
  expect(report.clockwiseDifference).not.toBeNull();
  expect(report.clockwiseDifference as number).toBeLessThan(8);
  expect(report.clockwiseDifference as number).toBeLessThan(
    (report.counterClockwiseDifference as number) / 2,
  );
  test.info().annotations.push({
    type: 'rotation',
    description: `clockwise difference ${String(report.clockwiseDifference)}, counter-clockwise ${String(report.counterClockwiseDifference)}`,
  });
});

test('Phase 2 G8 on a phone video: Chrome draws it turned as the probe says', async () => {
  const path = process.env['MOVIEMAKER_PHONE_VIDEO'];
  test.skip(
    path === undefined || path === '',
    'set MOVIEMAKER_PHONE_VIDEO to a local portrait video recorded on a phone',
  );
  test.setTimeout(300_000);
  const bytes = readFileSync(path as string);
  const location = await storeMedia('phone-video.bin', bytes);

  const value = valueOf(await probe('worker', location));
  const metadata = value.media.metadata as { width: number; height: number; rotation: number };
  const sideways = metadata.rotation === 90 || metadata.rotation === 270;
  const report = await checkTurn(bytes, metadata.rotation);

  expect([report.elementWidth, report.elementHeight]).toEqual(
    sideways ? [metadata.height, metadata.width] : [metadata.width, metadata.height],
  );
  expect(report.elementHeight, 'a portrait recording').toBeGreaterThan(report.elementWidth);
  expect(report.clockwiseDifference).not.toBeNull();
  expect(report.clockwiseDifference as number).toBeLessThan(8);
  if (sideways) {
    expect(report.clockwiseDifference as number).toBeLessThan(
      (report.counterClockwiseDifference as number) / 2,
    );
  }
  test.info().annotations.push({
    type: 'phone video',
    description: `${JSON.stringify(metadata)}; clockwise difference ${String(report.clockwiseDifference)}`,
  });
});
