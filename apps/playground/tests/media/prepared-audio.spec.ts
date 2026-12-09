import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { expect, test } from '@playwright/test';
import type { Browser, Page } from '@playwright/test';

import { closePage, openPlayground } from './playground';

interface AudioMeasurement {
  codec: string | null;
  canDecode: boolean;
  t0Micros: number | null;
  chunks: { timestampMicros: number; sampleRate: number; channels: number; frames: number }[];
  totalFrames: number;
  durationMicros: number;
  onsetFrame: number | null;
  onsetMs: number | null;
  leadPeak: number | null;
  toneEndFrame: number | null;
  fits: {
    channel: number;
    hz: number;
    amplitude: number;
    periodFrames: number;
    lagFrames: number | null;
  }[];
}

type Outcome<Output = unknown> =
  | { status: 'done'; output: Output }
  | { status: 'failed'; code: string; message: string }
  | { status: 'cancelled' };

type PreparedOutput =
  { audio: 'prepared'; location: string; frames: number; cached: boolean } | { audio: 'none' };

interface Preparation {
  fingerprint: string;
  hasAudio: boolean;
  job?: number;
}

type ReaderOpened = { ok: true; handle: number; frames: number } | { ok: false; code: string };

interface RangeReport {
  frames: number;
  wholeCount: number;
  wholeBase64: string;
  counts: number[];
  mismatches: number[];
}

interface WorkerStats {
  opens: string[];
  openReaders: number;
  peakOpenReaders: number;
  decodersCreated: number;
  peakDecoders: number;
  audioDecodersCreated: number;
  audioDecodersOpen: number;
  unhandledRejections: number;
}

interface StoredFileInfo {
  name: string;
  size: number;
}

// The part of the playground's job hook that code run inside the page calls.
interface PageJobs {
  submit(session: number, kind: string, input: unknown, options?: unknown): number;
  outcome(session: number, job: number): Promise<{ status: string }>;
  cancel(session: number, job: number): void;
}

interface Host {
  moviemakerPlayground?: unknown;
}

const FIXTURE_FOLDER = resolve(import.meta.dirname, '../../../../packages/media/src/fixtures');

// Restated from the fixtures' `made` records: the rate, channels, and seconds the generator was asked for.
const TRACKS = [
  { name: 'audio-aac', sampleRate: 44100, channels: 1, seconds: 1 },
  { name: 'video-h264-aac', sampleRate: 48000, channels: 2, seconds: 1.9 },
] as const;
type Track = (typeof TRACKS)[number];

// The mix's rate and the stores' names, restated from the plan.
const MIX_RATE = 48_000;
const HEADER_BYTES = 32;
const BYTES_PER_FRAME = 8;
const PCM_PREFIX = 'pcm1-';
const THUMBNAIL_PREFIX = 'thumb1-';
const INDEX_NAMES = ['index-lru1.json', 'index-pcm1.json'];
const EVICTION_SHARE = 0.9;
// One AAC frame's 1 024 samples, the bound on how far the prepared length may be from the made one.
const AAC_FRAME = 1024;

// The generator's tone is 440 Hz on the first channel and 880 Hz on the second, amplitude 0.25.
const TONE_HZ = [440, 880] as const;
const TONE_RMS = 0.25 / Math.SQRT2;
// The steady stretch of the tone that frequency and level are measured over.
const STRETCH_FROM = Math.round(0.2 * MIX_RATE);
const STRETCH_TO = Math.round(0.8 * MIX_RATE);
const FREQUENCY_TOLERANCE_HZ = 1;
// Measured on Windows, headless Google Chrome 158: each channel's RMS stayed within 0.00013 of the tone's (0.25 / √2).
const RMS_TOLERANCE = 0.0005;

// What went wrong on a page the specs did not expect: a console warning or error, an uncaught error.
const pageProblems: string[] = [];

// The cases each group ran, asserted by the last test.
const executed = {
  measurements: 0,
  prepared: 0,
  ranges: 0,
  noAudio: 0,
  hit: 0,
  twoLocations: 0,
  recomputed: 0,
  corrupt: 0,
  cancels: 0,
  thumbnailPartitionSteps: 0,
  audioPartitionSteps: 0,
  heldEntry: 0,
};

function fixtureBytes(name: string): Buffer {
  const text = readFileSync(resolve(FIXTURE_FOLDER, `${name}.fixture.ts`), 'utf8');
  const start = text.indexOf("'", text.indexOf('base64:')) + 1;
  return Buffer.from(text.slice(start, text.indexOf("'", start)), 'base64');
}

// Every file here is under 3 MiB, so its fingerprint hashes all of it.
async function fingerprintOf(bytes: Uint8Array): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new Uint8Array(bytes)));
  return `fp1-${bytes.length}-${Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('')}`;
}

// A fingerprint no file has: the job trusts the one it is given, so it makes one more entry of the same track.
const invented = (index: number): string => `fp1-1-${index.toString(16).padStart(64, '0')}`;

// A mulberry32, so every range and cancel delay is the same on each run.
function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296;
  };
}

// The prepared file's rules, restated: a 32-byte header of little-endian fields, then the samples.
function pcmProblem(bytes: Buffer): string | undefined {
  if (bytes.length < HEADER_BYTES) return 'shorter than its header';
  if (bytes.subarray(0, 8).toString('latin1') !== 'MMPCMF32') return 'magic';
  if (bytes.readUInt32LE(8) !== 1) return 'format version';
  if (bytes.readUInt32LE(12) !== HEADER_BYTES) return 'header length';
  if (bytes.readUInt32LE(16) !== MIX_RATE) return 'sample rate';
  if (bytes.readUInt32LE(20) !== 2) return 'channels';
  const frames = bytes.readBigUInt64LE(24);
  if (frames < 1n) return 'frames';
  if (BigInt(bytes.length) !== BigInt(HEADER_BYTES) + frames * BigInt(BYTES_PER_FRAME)) {
    return 'size';
  }
  return undefined;
}

const framesOf = (bytes: Buffer): number => Number(bytes.readBigUInt64LE(24));

function channelsOf(bytes: Buffer): [Float32Array, Float32Array] {
  const body = new Uint8Array(bytes.subarray(HEADER_BYTES));
  const interleaved = new Float32Array(body.buffer);
  const left = new Float32Array(interleaved.length / 2);
  const right = new Float32Array(interleaved.length / 2);
  for (let frame = 0; frame < left.length; frame += 1) {
    left[frame] = interleaved[2 * frame] as number;
    right[frame] = interleaved[2 * frame + 1] as number;
  }
  return [left, right];
}

// Frequency from the upward zero crossings, each placed by linear interpolation, and RMS, over the steady stretch.
function toneOf(channel: Float32Array): { hz: number; rms: number } {
  let crossings = 0;
  let first = 0;
  let last = 0;
  let squares = 0;
  for (let n = STRETCH_FROM; n < STRETCH_TO; n += 1) {
    const x = channel[n] as number;
    const before = channel[n - 1] as number;
    squares += x * x;
    if (before < 0 && x >= 0) {
      const at = n - 1 + -before / (x - before);
      if (crossings === 0) first = at;
      last = at;
      crossings += 1;
    }
  }
  return {
    hz: ((crossings - 1) * MIX_RATE) / (last - first),
    rms: Math.sqrt(squares / (STRETCH_TO - STRETCH_FROM)),
  };
}

function onsetOf(channels: readonly Float32Array[]): number {
  return Math.min(
    ...channels.map((values) => values.findIndex((value) => Math.abs(value) >= 0.01)),
  );
}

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

async function openLab(browser: Browser, fixtures: readonly string[]): Promise<Lab> {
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
    return lab;
  } catch (error) {
    await closePage(page);
    throw error;
  }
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
  options: {
    concurrency?: number;
    cacheBudgetBytes?: number;
    preparedAudioBudgetBytes?: number;
    readDelayMs?: number;
  } = {},
) => call<number>(lab.page, 'jobs.start', options);
const stopSession = (lab: Lab, session: number) => call<void>(lab.page, 'jobs.stop', session);
const workerStats = (lab: Lab, session: number) =>
  call<WorkerStats>(lab.page, 'jobs.stats', session);

const submitPrepared = (lab: Lab, session: number, location: string, fingerprint: string) =>
  call<number>(lab.page, 'jobs.submit', session, 'prepared-audio', { location, fingerprint });

const outcomeOf = <Output>(lab: Lab, session: number, job: number) =>
  call<Outcome<Output>>(lab.page, 'jobs.outcome', session, job);

// Runs a prepared-audio job of a stored fixture, under its own fingerprint unless one is given.
async function prepare(
  lab: Lab,
  session: number,
  name: string,
  fingerprint: string = fp(lab, name),
): Promise<PreparedOutput> {
  const outcome = await outcomeOf<PreparedOutput>(
    lab,
    session,
    await submitPrepared(lab, session, loc(lab, name), fingerprint),
  );
  if (outcome.status !== 'done') throw new Error(`the job ended ${JSON.stringify(outcome)}`);
  return outcome.output;
}

async function preparedFrames(
  lab: Lab,
  session: number,
  name: string,
  fingerprint?: string,
): Promise<number> {
  const output = await prepare(lab, session, name, fingerprint);
  if (output.audio !== 'prepared') throw new Error(`${name} has no audio`);
  return output.frames;
}

const listCache = async (lab: Lab): Promise<StoredFileInfo[]> =>
  (await call<StoredFileInfo[]>(lab.page, 'jobs.store.list', 'cache'))
    .filter((file) => !INDEX_NAMES.includes(file.name))
    .sort((a, b) => (a.name < b.name ? -1 : 1));
const pcmEntries = async (lab: Lab): Promise<StoredFileInfo[]> =>
  (await listCache(lab)).filter((file) => file.name.startsWith(PCM_PREFIX));
const stagedFiles = (lab: Lab) => call<string[]>(lab.page, 'jobs.store.staged');
const removeCache = (lab: Lab) => call<void>(lab.page, 'jobs.store.removeArea', 'cache');
const entryName = (fingerprint: string): string => `${PCM_PREFIX}${fingerprint}.pcm`;

async function readEntry(lab: Lab, name: string): Promise<Buffer> {
  return Buffer.from(await call<string>(lab.page, 'jobs.store.read', 'cache', name), 'base64');
}

const writeEntry = (lab: Lab, name: string, bytes: Uint8Array) =>
  call<string>(lab.page, 'jobs.store.write', 'cache', name, Buffer.from(bytes).toString('base64'));

const openReader = (lab: Lab, fingerprint: string) =>
  call<ReaderOpened>(lab.page, 'jobs.audio.open', fingerprint);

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

// Nothing a job opened is left: no staged file, no open reader or AudioDecoder in the worker.
async function expectNothingLeft(lab: Lab, session: number): Promise<void> {
  await waitFor(async () => {
    const stats = await workerStats(lab, session);
    return (
      stats.openReaders === 0 &&
      stats.audioDecodersOpen === 0 &&
      (await stagedFiles(lab)).length === 0
    );
  }, 'the worker to close its readers and decoders and the browser its staged files');
  const stats = await workerStats(lab, session);
  expect(stats.openReaders).toBe(0);
  expect(stats.audioDecodersOpen).toBe(0);
  expect(await stagedFiles(lab)).toEqual([]);
}

// The rule of the least recently used cache: after a put over the budget, delete the least recently used
// until the total is at most 90 % of it, never the entry just written or the last one returned.
function simulateLru(
  budget: number,
  sizes: ReadonlyMap<string, number>,
  steps: readonly string[],
): { hit: boolean; present: string[]; evicted: number }[] {
  const present = new Map<string, number>();
  let order: string[] = [];
  let lastReturned: string | undefined;
  return steps.map((key) => {
    const hit = present.has(key);
    let evicted = 0;
    order = [...order.filter((entry) => entry !== key), key];
    if (hit) {
      lastReturned = key;
    } else {
      present.set(key, sizes.get(key) as number);
      let sum = [...present.values()].reduce((all, size) => all + size, 0);
      if (sum > budget) {
        for (const candidate of [...order]) {
          if (sum <= Math.floor(budget * EVICTION_SHARE)) break;
          if (candidate === key || candidate === lastReturned) continue;
          present.delete(candidate);
          order = order.filter((entry) => entry !== candidate);
          sum -= sizes.get(candidate) as number;
          evicted += 1;
        }
      }
    }
    return { hit, present: [...present.keys()].sort(), evicted };
  });
}

const PARTITION_STEPS = [0, 1, 2, 0, 3, 4, 5, 4, 1, 3, 0];

test.describe('the measurement of what Chrome decodes', () => {
  let lab: Lab;

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(120_000);
    lab = await openLab(browser, []);
  });

  test.afterAll(async () => {
    await closeLab(lab);
  });

  for (const { name, sampleRate, channels, seconds } of TRACKS) {
    test(`${name}: AudioSampleSink's first timestamp, chunks, frames, duration, onset, lead, tone end, and phase are measured`, async ({
      browser,
      headless,
    }) => {
      const base64 = fixtureBytes(name).toString('base64');
      const measurement = await call<AudioMeasurement>(lab.page, 'media.measureAudio', base64);

      const made = Math.round(sampleRate * seconds);
      test.info().annotations.push({
        type: 'environment',
        description: `Google Chrome ${browser.version()}, ${headless ? 'headless' : 'headed'}`,
      });
      test.info().annotations.push({
        type: `audio-measurement ${name}`,
        description: JSON.stringify({
          fixture: name,
          ...measurement,
          t0Ms: measurement.t0Micros === null ? null : measurement.t0Micros / 1000,
          durationMs: measurement.durationMicros / 1000,
          madeFrames: made,
          // About P if the whole tone is shifted: where it ends against where the generator's ends.
          shiftFromToneEnd:
            measurement.toneEndFrame === null ? null : measurement.toneEndFrame + 1 - made,
        }),
      });

      expect(measurement.codec).toBe('mp4a.40.2');
      expect(measurement.canDecode).toBe(true);
      expect(measurement.chunks.length).toBeGreaterThan(0);
      expect(measurement.totalFrames).toBeGreaterThan(0);
      expect(measurement.totalFrames).toBe(
        measurement.chunks.reduce((sum, chunk) => sum + chunk.frames, 0),
      );
      expect(measurement.durationMicros).toBeGreaterThan(0);
      for (const chunk of measurement.chunks) {
        expect(chunk.frames).toBeGreaterThan(0);
        expect(chunk.sampleRate).toBe(sampleRate);
        expect(chunk.channels).toBe(channels);
      }
      // The file declares no priming, and the tone starts within one AAC frame.
      expect(measurement.t0Micros).toBe(0);
      expect(measurement.onsetFrame).not.toBeNull();
      expect(measurement.onsetFrame as number).toBeLessThanOrEqual(AAC_FRAME);
      expect(measurement.fits).toHaveLength(channels);
      executed.measurements += 1;
    });
  }
});

test.describe('the prepared audio of the fixtures', () => {
  let lab: Lab;
  let session: number;

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(120_000);
    lab = await openLab(browser, [...TRACKS.map(({ name }) => name), 'video-h264']);
    session = await startSession(lab);
  });

  test.afterAll(async () => {
    await closeLab(lab);
  });

  test.beforeEach(async () => {
    await removeCache(lab);
  });

  for (const track of TRACKS) {
    const { name, sampleRate, channels, seconds } = track;

    test(`${name}: the job gives 48 kHz stereo of the length asked for, the tones at their frequencies and level, and a mono track in both channels`, async () => {
      const preparation = await call<Preparation>(
        lab.page,
        'jobs.prepareAudio',
        session,
        loc(lab, name),
      );
      expect(preparation.fingerprint).toBe(fp(lab, name));
      expect(preparation.hasAudio).toBe(true);
      expect(preparation.job).toBeDefined();

      const job = preparation.job as number;
      const outcome = await outcomeOf<PreparedOutput>(lab, session, job);

      expect(outcome.status).toBe('done');
      const output = (outcome as { output: PreparedOutput }).output;
      expect(output.audio).toBe('prepared');
      const { frames, cached, location } = output as Extract<PreparedOutput, { audio: 'prepared' }>;
      expect(cached).toBe(false);
      const file = entryName(fp(lab, name));
      expect(location).toBe(await call<string>(lab.page, 'jobs.store.location', 'cache', file));
      expect(await pcmEntries(lab)).toEqual([
        { name: file, size: HEADER_BYTES + frames * BYTES_PER_FRAME },
      ]);

      const bytes = await readEntry(lab, file);
      expect(pcmProblem(bytes)).toBeUndefined();
      expect(framesOf(bytes)).toBe(frames);
      // Within one AAC frame, at the source's rate, of the length the generator was asked for.
      const wanted = Math.round(seconds * MIX_RATE);
      const bound = Math.ceil((AAC_FRAME * MIX_RATE) / sampleRate);
      expect(Math.abs(frames - wanted), `${frames} frames against ${wanted}`).toBeLessThanOrEqual(
        bound,
      );

      const [left, right] = channelsOf(bytes);
      if (channels === 1) {
        expect(Buffer.from(left.buffer).equals(Buffer.from(right.buffer))).toBe(true);
      }
      const measured = [toneOf(left), toneOf(right)];
      for (const [channel, { hz, rms }] of measured.entries()) {
        const expectedHz = TONE_HZ[channels === 1 ? 0 : channel] as number;
        expect(Math.abs(hz - expectedHz), `channel ${channel}: ${hz} Hz`).toBeLessThanOrEqual(
          FREQUENCY_TOLERANCE_HZ,
        );
        expect(Math.abs(rms - TONE_RMS), `channel ${channel}: RMS ${rms}`).toBeLessThanOrEqual(
          RMS_TOLERANCE,
        );
      }
      test.info().annotations.push({
        type: `prepared ${name}`,
        description: JSON.stringify({
          frames,
          wanted,
          difference: frames - wanted,
          bound,
          onsetFrame: onsetOf([left, right]),
          hz: measured.map(({ hz }) => hz),
          rmsDeviation: measured.map(({ rms }) => rms - TONE_RMS),
        }),
      });

      const progress = await call<number[]>(lab.page, 'jobs.progress', session, job);
      expect(progress.length).toBeGreaterThan(0);
      expect(progress.every((fraction) => fraction > 0 && fraction <= 1)).toBe(true);
      expect([...progress].sort((a, b) => a - b)).toEqual(progress);
      await expectQuiet(lab, session);
      await expectNothingLeft(lab, session);
      executed.prepared += 1;
    });

    test(`${name}: 200 seeded range reads through a page reader equal the same frames of a whole read`, async () => {
      const frames = await preparedFrames(lab, session, name);
      const bytes = await readEntry(lab, entryName(fp(lab, name)));
      const random = seeded(frames);
      const ranges: [number, number][] = [
        [0, 1],
        [0, frames],
        [frames - 1, 1],
        [frames, 16],
        [frames - 5, 100],
        [frames + 5000, 3],
      ];
      while (ranges.length < 200) {
        ranges.push([Math.floor(random() * (frames + 2000)), 1 + Math.floor(random() * 4096)]);
      }
      const opened = await openReader(lab, fp(lab, name));
      expect(opened).toMatchObject({ ok: true, frames });
      const { handle } = opened as { handle: number };

      const report = await call<RangeReport>(lab.page, 'jobs.audio.readRanges', handle, ranges);
      await call(lab.page, 'jobs.audio.close', handle);

      expect(report.frames).toBe(frames);
      expect(report.wholeCount).toBe(frames);
      expect(Buffer.from(report.wholeBase64, 'base64').equals(bytes.subarray(HEADER_BYTES))).toBe(
        true,
      );
      expect(report.counts).toEqual(
        ranges.map(([start, length]) => Math.min(length, Math.max(0, frames - start))),
      );
      expect(report.mismatches).toEqual([]);
      expect(await call<number>(lab.page, 'jobs.audio.openReaders')).toBe(0);
      executed.ranges += 1;
    });
  }

  test('video-h264 has no audio: the check submits no job, a forced job answers none, and nothing is stored', async () => {
    const fresh = await startSession(lab);

    const preparation = await call<Preparation>(
      lab.page,
      'jobs.prepareAudio',
      fresh,
      loc(lab, 'video-h264'),
    );

    expect(preparation).toEqual({ fingerprint: fp(lab, 'video-h264'), hasAudio: false });
    expect(await call<number>(lab.page, 'jobs.jobCount', fresh)).toBe(0);
    const forced = await outcomeOf<PreparedOutput>(
      lab,
      fresh,
      await submitPrepared(lab, fresh, loc(lab, 'video-h264'), fp(lab, 'video-h264')),
    );
    expect(forced).toEqual({ status: 'done', output: { audio: 'none' } });
    expect(await listCache(lab)).toEqual([]);
    expect(await openReader(lab, fp(lab, 'video-h264'))).toEqual({
      ok: false,
      code: 'not-prepared',
    });
    const stats = await workerStats(lab, fresh);
    expect(stats.audioDecodersCreated).toBe(0);
    await expectQuiet(lab, fresh);
    await expectNothingLeft(lab, fresh);
    await stopSession(lab, fresh);
    executed.noAudio += 1;
  });

  test('a second job for the same track is a hit: the same entry, and neither the original nor an AudioDecoder is touched', async () => {
    const fresh = await startSession(lab);
    const first = await prepare(lab, fresh, 'video-h264-aac');
    const before = await workerStats(lab, fresh);

    const second = await prepare(lab, fresh, 'video-h264-aac');
    const after = await workerStats(lab, fresh);

    expect(first).toMatchObject({ audio: 'prepared', cached: false });
    expect(second).toEqual({ ...first, cached: true });
    expect(before.audioDecodersCreated).toBeGreaterThan(0);
    expect(after.audioDecodersCreated).toBe(before.audioDecodersCreated);
    expect(after.opens.slice(before.opens.length)).not.toContain(loc(lab, 'video-h264-aac'));
    expect(await pcmEntries(lab)).toHaveLength(1);
    await expectQuiet(lab, fresh);
    await expectNothingLeft(lab, fresh);
    await stopSession(lab, fresh);
    executed.hit += 1;
  });

  test('the same bytes under two locations share one entry, and the second location is never opened', async () => {
    const fresh = await startSession(lab);
    const copy = await store(
      lab,
      'second project',
      fixtureBytes('audio-aac'),
      'second-project-audio.bin',
    );
    const first = await prepare(lab, fresh, 'audio-aac');
    const before = await workerStats(lab, fresh);

    const reused = await prepare(lab, fresh, 'second-project-audio.bin', fp(lab, 'audio-aac'));
    const after = await workerStats(lab, fresh);

    expect(fp(lab, 'second-project-audio.bin')).toBe(fp(lab, 'audio-aac'));
    expect(first).toMatchObject({ audio: 'prepared', cached: false });
    expect(reused).toEqual({ ...first, cached: true });
    expect(after.opens.slice(before.opens.length)).not.toContain(copy);
    expect(after.opens.slice(before.opens.length)).not.toContain(loc(lab, 'audio-aac'));
    expect(after.audioDecodersCreated).toBe(before.audioDecodersCreated);
    expect(await pcmEntries(lab)).toHaveLength(1);
    await stopSession(lab, fresh);
    executed.twoLocations += 1;
  });

  test('after the cache area is deleted the job makes the same file again, bit for bit', async () => {
    const fresh = await startSession(lab);
    const file = entryName(fp(lab, 'video-h264-aac'));
    const made = await prepare(lab, fresh, 'video-h264-aac');
    const before = await readEntry(lab, file);

    await removeCache(lab);

    expect(await listCache(lab)).toEqual([]);
    expect(await openReader(lab, fp(lab, 'video-h264-aac'))).toEqual({
      ok: false,
      code: 'not-prepared',
    });
    const again = await prepare(lab, fresh, 'video-h264-aac');
    expect(again).toEqual({ ...made, cached: false });
    const after = await readEntry(lab, file);
    expect(after.equals(before)).toBe(true);
    expect(pcmProblem(after)).toBeUndefined();
    expect(((await prepare(lab, fresh, 'video-h264-aac')) as { cached: boolean }).cached).toBe(
      true,
    );
    await expectQuiet(lab, fresh);
    await stopSession(lab, fresh);
    executed.recomputed += 1;
  });

  test('an entry that fails its checks is a miss for the reader, which deletes nothing, and the job deletes it and makes it again', async () => {
    const fresh = await startSession(lab);
    const file = entryName(fp(lab, 'audio-aac'));
    await prepare(lab, fresh, 'audio-aac');
    const good = await readEntry(lab, file);
    const withByte = (at: number, value: number): Buffer => {
      const copy = Buffer.from(good);
      copy[at] = value;
      return copy;
    };
    const bigger = Buffer.from(good);
    bigger.writeBigUInt64LE(BigInt(framesOf(good)) + 1n, 24);
    const cases: [string, Buffer][] = [
      ['a byte short', good.subarray(0, good.length - 1)],
      ['a byte long', Buffer.concat([good, Buffer.from([0])])],
      ['the wrong magic', withByte(0, 0x58)],
      ['the wrong rate', withByte(16, 0x44)],
      ['a frame count that does not match the size', bigger],
      ['shorter than the header', good.subarray(0, 10)],
      ['empty', Buffer.alloc(0)],
    ];

    for (const [label, bytes] of cases) {
      await writeEntry(lab, file, bytes);
      expect(pcmProblem(bytes), label).toBeDefined();

      expect(await openReader(lab, fp(lab, 'audio-aac')), label).toEqual({
        ok: false,
        code: 'invalid',
      });
      expect(
        (await pcmEntries(lab)).map((entry) => entry.size),
        label,
      ).toEqual([bytes.length]);
      const redone = await prepare(lab, fresh, 'audio-aac');

      expect(redone, label).toMatchObject({ audio: 'prepared', cached: false });
      expect((await readEntry(lab, file)).equals(good), label).toBe(true);
      expect(((await prepare(lab, fresh, 'audio-aac')) as { cached: boolean }).cached, label).toBe(
        true,
      );
      executed.corrupt += 1;
    }
    expect(await call<number>(lab.page, 'jobs.audio.openReaders')).toBe(0);
    await expectQuiet(lab, fresh);
    await expectNothingLeft(lab, fresh);
    await stopSession(lab, fresh);
  });
});

test.describe('cancelling a preparation', () => {
  let lab: Lab;

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(120_000);
    lab = await openLab(
      browser,
      TRACKS.map(({ name }) => name),
    );
  });

  test.afterAll(async () => {
    await closeLab(lab);
  });

  test('20 jobs, all but the first cancelled after seeded delays, leave only whole entries, no staged file, and no open AudioDecoder', async () => {
    await removeCache(lab);
    const random = seeded(20261209);
    const session = await startSession(lab, { concurrency: 2, readDelayMs: 4 });
    const jobs = Array.from({ length: 20 }, (_, index) => {
      const track = TRACKS[index % TRACKS.length] as Track;
      return { fingerprint: invented(index), name: track.name };
    });
    // The first job is left to finish, so the entries checked below are not vacuous.
    const delays = jobs.map((_, index) => (index === 0 ? -1 : Math.floor(random() * 1200)));

    const outcomes = await lab.page.evaluate(
      async ([sessionNumber, requests, after]) => {
        const { jobs: hook } = (globalThis as Host).moviemakerPlayground as { jobs: PageJobs };
        const numbers = requests.map((input) =>
          hook.submit(sessionNumber, 'prepared-audio', input),
        );
        const cancels = numbers.map(
          (number, index) =>
            new Promise<void>((resolveCancel) => {
              if ((after[index] as number) < 0) {
                resolveCancel();
                return;
              }
              setTimeout(() => {
                hook.cancel(sessionNumber, number);
                resolveCancel();
              }, after[index]);
            }),
        );
        const settled = await Promise.all(
          numbers.map((number) => hook.outcome(sessionNumber, number)),
        );
        await Promise.all(cancels);
        return settled;
      },
      [
        session,
        jobs.map(({ fingerprint, name }) => ({ location: loc(lab, name), fingerprint })),
        delays,
      ] as const,
    );

    expect(outcomes).toHaveLength(20);
    const statuses = outcomes.map((outcome) => outcome.status);
    expect(statuses.filter((status) => status !== 'done' && status !== 'cancelled')).toEqual([]);
    expect(statuses).toContain('cancelled');
    expect(statuses[0]).toBe('done');
    await expectNothingLeft(lab, session);
    const entries = await pcmEntries(lab);
    const known = new Map(jobs.map(({ fingerprint, name }) => [entryName(fingerprint), name]));
    const sizes = new Map<string, number>();
    for (const entry of entries) {
      const name = known.get(entry.name);
      expect(name, entry.name).toBeDefined();
      const bytes = await readEntry(lab, entry.name);
      expect(pcmProblem(bytes), entry.name).toBeUndefined();
      expect(bytes.length).toBe(entry.size);
      const frames = framesOf(bytes);
      // Every entry of one track has the length every other has.
      expect(sizes.get(name as string) ?? frames, entry.name).toBe(frames);
      sizes.set(name as string, frames);
    }
    const done = jobs.flatMap(({ fingerprint }, index) =>
      outcomes[index]?.status === 'done' ? [entryName(fingerprint)] : [],
    );
    expect(entries.map((entry) => entry.name)).toEqual(expect.arrayContaining(done));
    test.info().annotations.push({
      type: 'cancels',
      description: `${done.length} of 20 jobs finished before their cancel; ${entries.length} entries stored`,
    });
    await expectQuiet(lab, session);
    await stopSession(lab, session);
    executed.cancels += 1;
  });
});

test.describe('the cache partition', () => {
  let lab: Lab;

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(120_000);
    lab = await openLab(browser, [
      'audio-aac',
      'video-h264-aac',
      ...[1, 2, 3, 4, 5, 6].map((orientation) => `photo-orientation-${orientation}`),
    ]);
  });

  test.beforeEach(async () => {
    await removeCache(lab);
  });

  test.afterAll(async () => {
    await closeLab(lab);
  });

  // Files of no known prefix, one empty: neither cache may count, evict, or delete them.
  const strangers: [string, Uint8Array][] = [
    ['other-file.bin', Uint8Array.from({ length: 50 }, (_, index) => (index * 5 + 1) & 0xff)],
    ['empty-other-file.bin', new Uint8Array(0)],
    ['thumb0-old.jpg', Uint8Array.from({ length: 40 }, (_, index) => (index * 7 + 3) & 0xff)],
    ['pcm0-old.pcm', Uint8Array.from({ length: 40 }, (_, index) => (index * 11 + 5) & 0xff)],
  ];
  const strangerEntries = () =>
    strangers
      .map(([name, bytes]) => ({ name, size: bytes.length }))
      .sort((a, b) => (a.name < b.name ? -1 : 1));

  test('a small thumbnail budget evicts only thumb1- files, least recently used first, and leaves prepared audio and strangers', async () => {
    const photos = [1, 2, 3, 4, 5, 6].map((orientation) => `photo-orientation-${orientation}`);
    const thumbnail = async (session: number, name: string) =>
      outcomeOf<{ cached: boolean }>(
        lab,
        session,
        await call<number>(lab.page, 'jobs.submit', session, 'thumbnail', {
          location: loc(lab, name),
          fingerprint: fp(lab, name),
          media: 'photo',
          rotation: 0,
          side: 96,
        }),
      );
    const thumbName = (name: string) => `${THUMBNAIL_PREFIX}${fp(lab, name)}-s96.jpg`;

    // The sizes the entries have, made once with no budget to speak of.
    const first = await startSession(lab);
    for (const name of photos) await thumbnail(first, name);
    const sizes = new Map<string, number>();
    for (const entry of await listCache(lab)) sizes.set(entry.name, entry.size);
    expect(sizes.size).toBe(photos.length);
    await removeCache(lab);
    await stopSession(lab, first);
    const budget = Math.round(
      ([...sizes.values()].reduce((all, size) => all + size, 0) / photos.length) * 3.5,
    );
    const session = await startSession(lab, { cacheBudgetBytes: budget });

    // Prepared audio of two tracks, each far larger than the budget, and the strangers.
    const kept: StoredFileInfo[] = [];
    for (const [index, track] of TRACKS.entries()) {
      const frames = await preparedFrames(lab, session, track.name, invented(index));
      kept.push({
        name: entryName(invented(index)),
        size: HEADER_BYTES + frames * BYTES_PER_FRAME,
      });
    }
    for (const [name, bytes] of strangers) await writeEntry(lab, name, bytes);
    expect(Math.min(...kept.map((entry) => entry.size))).toBeGreaterThan(budget);
    const fixed = [...kept, ...strangerEntries()].sort((a, b) => (a.name < b.name ? -1 : 1));

    const steps = PARTITION_STEPS.map((step) => thumbName(photos[step] as string));
    const expected = simulateLru(budget, sizes, steps);
    let evictions = 0;
    for (const [at, step] of PARTITION_STEPS.entries()) {
      const name = photos[step] as string;
      const outcome = await thumbnail(session, name);

      expect(outcome, `step ${at}`).toMatchObject({
        status: 'done',
        output: { cached: (expected[at] as { hit: boolean }).hit },
      });
      const listed = await listCache(lab);
      const thumbs = listed.filter((entry) => entry.name.startsWith(THUMBNAIL_PREFIX));
      expect(
        thumbs.map((entry) => entry.name),
        `after ${name}`,
      ).toEqual((expected[at] as { present: string[] }).present);
      expect(
        listed.filter((entry) => !entry.name.startsWith(THUMBNAIL_PREFIX)),
        `after ${name}`,
      ).toEqual(fixed);
      expect(thumbs.reduce((all, entry) => all + entry.size, 0)).toBeLessThanOrEqual(budget);
      evictions += (expected[at] as { evicted: number }).evicted;
      executed.thumbnailPartitionSteps += 1;
    }
    expect(evictions).toBeGreaterThanOrEqual(4);
    // The prepared audio that sat above the thumbnail budget is still whole.
    for (const entry of kept) expect(pcmProblem(await readEntry(lab, entry.name))).toBeUndefined();
    await expectQuiet(lab, session);
    await stopSession(lab, session);
  });

  test('a small prepared-audio budget evicts only pcm1- files, least recently used first, and leaves thumbnails and strangers', async () => {
    const first = await startSession(lab);
    const frames = await preparedFrames(lab, first, 'audio-aac', invented(100));
    const size = HEADER_BYTES + frames * BYTES_PER_FRAME;
    await removeCache(lab);
    await stopSession(lab, first);
    const budget = Math.round(size * 3.5);
    const session = await startSession(lab, { preparedAudioBudgetBytes: budget });

    const kept: StoredFileInfo[] = [];
    for (const orientation of [1, 2]) {
      const name = `photo-orientation-${orientation}`;
      const outcome = await outcomeOf<{ location: string }>(
        lab,
        session,
        await call<number>(lab.page, 'jobs.submit', session, 'thumbnail', {
          location: loc(lab, name),
          fingerprint: fp(lab, name),
          media: 'photo',
          rotation: 0,
          side: 96,
        }),
      );
      expect(outcome.status).toBe('done');
    }
    for (const entry of await listCache(lab)) kept.push(entry);
    expect(kept).toHaveLength(2);
    for (const [name, bytes] of strangers) await writeEntry(lab, name, bytes);
    const fixed = [...kept, ...strangerEntries()].sort((a, b) => (a.name < b.name ? -1 : 1));

    const names = [0, 1, 2, 3, 4, 5].map((index) => entryName(invented(index)));
    const sizes = new Map(names.map((name) => [name, size]));
    const expected = simulateLru(
      budget,
      sizes,
      PARTITION_STEPS.map((step) => names[step] as string),
    );
    let evictions = 0;
    for (const [at, step] of PARTITION_STEPS.entries()) {
      const output = await prepare(lab, session, 'audio-aac', invented(step));

      expect(output, `step ${at}`).toMatchObject({
        audio: 'prepared',
        cached: (expected[at] as { hit: boolean }).hit,
      });
      const listed = await listCache(lab);
      const pcm = listed.filter((entry) => entry.name.startsWith(PCM_PREFIX));
      expect(
        pcm.map((entry) => entry.name),
        `after step ${at}`,
      ).toEqual((expected[at] as { present: string[] }).present);
      expect(
        listed.filter((entry) => !entry.name.startsWith(PCM_PREFIX)),
        `after step ${at}`,
      ).toEqual(fixed);
      expect(pcm.reduce((all, entry) => all + entry.size, 0)).toBeLessThanOrEqual(budget);
      evictions += (expected[at] as { evicted: number }).evicted;
      executed.audioPartitionSteps += 1;
    }
    expect(evictions).toBeGreaterThanOrEqual(4);
    await expectQuiet(lab, session);
    await stopSession(lab, session);
  });

  test('an entry open in a page reader survives an eviction in the job worker, and is evicted once the reader is closed', async () => {
    const first = await startSession(lab);
    const big = await preparedFrames(lab, first, 'video-h264-aac');
    const small = await preparedFrames(lab, first, 'audio-aac');
    await removeCache(lab);
    await stopSession(lab, first);
    const bigSize = HEADER_BYTES + big * BYTES_PER_FRAME;
    const smallSize = HEADER_BYTES + small * BYTES_PER_FRAME;
    // The big entry alone fits, with the small one it does not, and without the big one the rest is under 90 %.
    const budget = bigSize + Math.floor(smallSize / 2);
    expect(smallSize).toBeLessThan(Math.floor(budget * EVICTION_SHARE));
    const session = await startSession(lab, { preparedAudioBudgetBytes: budget });
    const bigName = entryName(fp(lab, 'video-h264-aac'));
    const smallName = entryName(fp(lab, 'audio-aac'));
    const thirdName = entryName(invented(7));

    await prepare(lab, session, 'video-h264-aac');
    const whole = await readEntry(lab, bigName);
    const opened = await openReader(lab, fp(lab, 'video-h264-aac'));
    expect(opened).toMatchObject({ ok: true, frames: big });
    const { handle } = opened as { handle: number };

    // The small entry takes the area over the budget, and the big one, the least recently used, is held.
    await prepare(lab, session, 'audio-aac');

    expect((await pcmEntries(lab)).map((entry) => entry.name)).toEqual([bigName, smallName].sort());
    const report = await call<RangeReport>(lab.page, 'jobs.audio.readRanges', handle, [[0, 100]]);
    expect(Buffer.from(report.wholeBase64, 'base64').equals(whole.subarray(HEADER_BYTES))).toBe(
      true,
    );
    expect(report.mismatches).toEqual([]);

    await call(lab.page, 'jobs.audio.close', handle);
    expect(await call<number>(lab.page, 'jobs.audio.openReaders')).toBe(0);
    // The next put finds the big entry free, and takes it.
    await prepare(lab, session, 'audio-aac', invented(7));

    expect((await pcmEntries(lab)).map((entry) => entry.name)).toEqual(
      [smallName, thirdName].sort(),
    );
    expect(await openReader(lab, fp(lab, 'video-h264-aac'))).toEqual({
      ok: false,
      code: 'not-prepared',
    });
    await expectQuiet(lab, session);
    await expectNothingLeft(lab, session);
    await stopSession(lab, session);
    executed.heldEntry += 1;
  });
});

test('the groups ran every case, and no page raised an error or a console warning', () => {
  expect(executed).toEqual({
    measurements: 2,
    prepared: 2,
    ranges: 2,
    noAudio: 1,
    hit: 1,
    twoLocations: 1,
    recomputed: 1,
    corrupt: 7,
    cancels: 1,
    thumbnailPartitionSteps: PARTITION_STEPS.length,
    audioPartitionSteps: PARTITION_STEPS.length,
    heldEntry: 1,
  });
  expect(pageProblems).toEqual([]);
});
