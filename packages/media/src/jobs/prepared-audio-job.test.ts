import { describe, expect, it, vi } from 'vitest';

import type { Micros } from '@moviemaker/core';
import type { MediaAccess, MediaReader, PlatformFailure } from '@moviemaker/platform';
import { createFakePlatform } from '@moviemaker/platform/testing';
import type { FakePlatform } from '@moviemaker/platform/testing';

import type { AudioSamples, DecodedAudioChunk } from '../audio-samples';
import { decodePcm1Samples, parsePcm1Header } from '../prepared-audio/pcm-format';
import { createResampler, resampledLength } from '../prepared-audio/resampler';
import type * as ResamplerModule from '../prepared-audio/resampler';
import type { CacheResult, EntryWriter } from './cache-area';
import { openPreparedAudioCache } from './prepared-audio-cache';
import type { PreparedAudioHit } from './prepared-audio-cache';
import {
  CHUNK_TIMESTAMP_TOLERANCE_FRAMES,
  MAX_AUDIO_SHORTFALL_FRAMES,
  PREPARED_AUDIO_JOB_TIMEOUT_MS,
  createPreparedAudioJob,
  createPreparedAudioJobWith,
  preparedAudioJobKey,
} from './prepared-audio-job';
import type {
  PreparedAudioJobInput,
  PreparedAudioJobOutput,
  PreparedAudioJobParts,
} from './prepared-audio-job';
import { JobFailure, createJobScheduler } from './scheduler';
import type { SchedulerTimers } from './scheduler';

// Records the most frames one `push` gave back, which is what the job holds at a time.
const pushed = vi.hoisted(() => ({ largest: 0 }));

vi.mock('../prepared-audio/resampler', async (importOriginal) => {
  const original = await importOriginal<typeof ResamplerModule>();
  return {
    ...original,
    createResampler: (inputRate: number, channels: number) => {
      const resampler = original.createResampler(inputRate, channels);
      return {
        ...resampler,
        push(planes: readonly Float32Array[]) {
          const out = resampler.push(planes);
          pushed.largest = Math.max(pushed.largest, out[0]?.length ?? 0);
          return out;
        },
      };
    },
  };
});

const BLOCK_BYTES = 384_000;
const HEADER_BYTES = 32;
const AREA_PREFIX = 'memory:app/cache/';

function fp(n: number): string {
  return `fp1-${1000 + n}-${n.toString(16).padStart(64, '0')}`;
}

const INPUT: PreparedAudioJobInput = { location: 'memory:media/song.m4a', fingerprint: fp(1) };

/** The decoded signal: frame `j` of `channel`, never 0 so a zero is a fill. */
function signal(channel: number, j: number): number {
  const value = Math.fround((((j * 7919 + channel * 104_729) % 2_001) - 1_000) / 1_000);
  return value === 0 ? 0.5 : value;
}

interface DecodedTrack {
  readonly rate: number;
  readonly channels: number;
  /** The first chunk's timestamp. */
  readonly t0: Micros;
  /** Frames the decoder gives in all. */
  readonly total: number;
  /** Frames per chunk. */
  readonly chunkFrames: number;
}

function chunkAt(track: DecodedTrack, index: number): DecodedAudioChunk | undefined {
  const start = index * track.chunkFrames;
  if (start >= track.total) return undefined;
  const frames = Math.min(track.chunkFrames, track.total - start);
  const planes = Array.from({ length: Math.min(track.channels, 2) }, (_, channel) =>
    Float32Array.from({ length: frames }, (_unused, i) => signal(channel, start + i)),
  );
  return {
    timestamp: track.t0 + Math.round((start * 1_000_000) / track.rate),
    sampleRate: track.rate,
    channels: track.channels,
    frames,
    planes,
  };
}

/** What a prepared file holds for `track` decoded as above and a duration of `duration`, from rules written out afresh. */
function expectedFrames(track: DecodedTrack, duration: Micros) {
  const { rate, channels, t0, total } = track;
  const inputFrames = Math.floor((duration * rate) / 1_000_000 + 0.5);
  const lead = t0 > 0 ? Math.floor((t0 * rate) / 1_000_000 + 0.5) : 0;
  const drop = t0 < 0 ? Math.floor((-t0 * rate) / 1_000_000 + 0.5) : 0;
  const pick = (channel: number): Float32Array =>
    Float32Array.from({ length: inputFrames }, (_, i) => {
      const j = i - lead + drop;
      return j >= 0 && j < total ? signal(channel, j) : 0;
    });
  const left = pick(0);
  const right = channels >= 2 ? pick(1) : left;
  if (rate === 48_000) return { left, right };
  const resampler = createResampler(rate, 2);
  const parts = [resampler.push([left, right]), resampler.finish()];
  return {
    left: Float32Array.from(parts.flatMap((part) => Array.from(part[0] ?? []))),
    right: Float32Array.from(parts.flatMap((part) => Array.from(part[1] ?? []))),
  };
}

function firstDifference(actual: Float32Array, expected: Float32Array): number {
  if (actual.length !== expected.length) return Math.min(actual.length, expected.length);
  const index = actual.findIndex((value, i) => !Object.is(value, expected[i]));
  return index;
}

interface Steps {
  count: number;
  readonly abortAt: number | undefined;
  readonly controller: AbortController;
}

/** One awaited call ends: the call that is the `abortAt`th aborts the job's signal while it is in flight. */
async function step(steps: Steps): Promise<void> {
  await Promise.resolve();
  steps.count += 1;
  if (steps.count === steps.abortAt) steps.controller.abort();
}

interface SeamSpec {
  readonly track: DecodedTrack;
  readonly duration: Micros;
  readonly audio?: boolean;
  readonly canDecode?: boolean;
  readonly codec?: string;
  /** Calls to `next` (from 1) that throw this error. */
  readonly failNextAt?: { readonly call: number; readonly error: unknown };
  /** A call to `next` that waits for the gate first. */
  readonly gateNextAt?: { readonly call: number; readonly gate: Promise<void> };
  /** Replaces the track's chunks. */
  readonly chunks?: (index: number) => DecodedAudioChunk | undefined;
}

function createFakeSeam(steps: Steps, spec: SeamSpec, observe: (pulledFrames: number) => void) {
  const state = { opened: 0, closed: 0, nexts: 0, pulledFrames: 0, overlaps: 0, busy: false };
  const chunkOf = spec.chunks ?? ((index: number) => chunkAt(spec.track, index));

  async function call<T>(work: () => Promise<T> | T): Promise<T> {
    if (state.busy) state.overlaps += 1;
    state.busy = true;
    try {
      const value = await work();
      await step(steps);
      return value;
    } finally {
      state.busy = false;
    }
  }

  const samples: AudioSamples = {
    hasAudio: () => call(() => spec.audio ?? true),
    codec: () => call(() => spec.codec ?? 'aac'),
    canDecode: () => call(() => spec.canDecode ?? true),
    duration: () => call(() => spec.duration),
    next: () =>
      call(async () => {
        state.nexts += 1;
        observe(state.pulledFrames);
        if (spec.failNextAt?.call === state.nexts) throw spec.failNextAt.error;
        if (spec.gateNextAt?.call === state.nexts) await spec.gateNextAt.gate;
        const chunk = chunkOf(state.nexts - 1);
        state.pulledFrames += chunk?.frames ?? 0;
        return chunk;
      }),
    close() {
      state.closed += 1;
    },
  };
  return { samples, state };
}

interface FakeWriterRecord {
  readonly writes: { readonly position: number; readonly length: number }[];
  bytes: Uint8Array;
  aborted: boolean;
  closed: boolean;
}

interface CacheScript {
  readonly failBegin?: boolean;
  /** The write (from 1) that fails. */
  readonly failWriteAt?: number;
  readonly failGet?: boolean;
  readonly hit?: PreparedAudioHit;
}

function failureOf<T>(code: 'aborted' | 'io-error', message: string): CacheResult<T> {
  return { ok: false, failure: { code, message } };
}

function createFakeCache(steps: Steps, script: CacheScript = {}) {
  const entries = new Map<string, Uint8Array>();
  const writers: FakeWriterRecord[] = [];
  const state = { gets: 0, begins: 0 };

  function createWriter(fingerprint: string, signal: AbortSignal | undefined): EntryWriter {
    const record: FakeWriterRecord = {
      writes: [],
      bytes: new Uint8Array(0),
      aborted: false,
      closed: false,
    };
    writers.push(record);
    let done = false;
    const discard = (): void => {
      record.aborted = true;
      done = true;
    };
    const finished = (): never => {
      throw new Error('The entry writer is finished');
    };
    return {
      async write(position, data) {
        if (done) return finished();
        if (signal?.aborted) {
          discard();
          return failureOf('aborted', 'Aborted while storing');
        }
        record.writes.push({ position, length: data.length });
        const grown = new Uint8Array(Math.max(record.bytes.length, position + data.length));
        grown.set(record.bytes);
        grown.set(data, position);
        record.bytes = grown;
        if (record.writes.length === script.failWriteAt) {
          discard();
          return failureOf('io-error', 'The disk refused');
        }
        await step(steps);
        if (signal?.aborted) {
          discard();
          return failureOf('aborted', 'Aborted while storing');
        }
        return { ok: true, value: undefined };
      },
      async close() {
        if (done) return finished();
        if (signal?.aborted) {
          discard();
          return failureOf('aborted', 'Aborted while storing');
        }
        entries.set(fingerprint, record.bytes.slice());
        done = true;
        record.closed = true;
        await step(steps);
        return {
          ok: true,
          value: {
            location: `${AREA_PREFIX}pcm1-${fingerprint}.pcm`,
            size: record.bytes.length,
            evicted: 0,
            evictionFailures: 0,
            overBudget: false,
          },
        };
      },
      async abort() {
        if (done) return;
        discard();
      },
    };
  }

  const cache: PreparedAudioJobParts['cache'] = {
    async get() {
      state.gets += 1;
      await step(steps);
      if (script.failGet) return failureOf('io-error', 'The listing failed');
      return { ok: true, value: script.hit };
    },
    async begin(fingerprint, options) {
      state.begins += 1;
      if (script.failBegin) return failureOf('io-error', 'No space');
      const writer = createWriter(fingerprint, options?.signal);
      await step(steps);
      return { ok: true, value: writer };
    },
  };
  return { cache, entries, writers, state };
}

function createFakeAccess(steps: Steps, failure?: PlatformFailure) {
  const state = { opens: 0, readersOpen: 0 };
  const access: MediaAccess = {
    async open() {
      state.opens += 1;
      await step(steps);
      if (failure) return { ok: false, failure };
      state.readersOpen += 1;
      let closed = false;
      const reader: MediaReader = {
        size: 1_000,
        read: () => Promise.reject(new Error('the fake seam reads nothing')),
        close() {
          if (closed) return;
          closed = true;
          state.readersOpen -= 1;
        },
      };
      return { ok: true, value: reader };
    },
  };
  return { access, state };
}

type Outcome =
  | { readonly status: 'done'; readonly output: PreparedAudioJobOutput }
  | { readonly status: 'failed'; readonly code: string; readonly message: string };

async function settle(promise: Promise<PreparedAudioJobOutput>): Promise<Outcome> {
  try {
    return { status: 'done', output: await promise };
  } catch (error) {
    if (error instanceof JobFailure) {
      return { status: 'failed', code: error.code, message: error.message };
    }
    return { status: 'failed', code: 'failed', message: String(error) };
  }
}

interface RigOptions {
  readonly abortAt?: number;
  readonly cache?: CacheScript;
  readonly accessFailure?: PlatformFailure;
}

function rig(spec: SeamSpec, options: RigOptions = {}) {
  const steps: Steps = {
    count: 0,
    abortAt: options.abortAt,
    controller: new AbortController(),
  };
  const cache = createFakeCache(steps, options.cache);
  const writtenFrames = (): number =>
    cache.writers.reduce(
      (sum, record) =>
        sum +
        record.writes
          .filter((write) => write.position >= HEADER_BYTES)
          .reduce((frames, write) => frames + write.length / 8, 0),
      0,
    );
  const lags: number[] = [];
  const seam = createFakeSeam(steps, spec, (pulledFrames) => {
    lags.push((pulledFrames * 48_000) / spec.track.rate - writtenFrames());
  });
  const access = createFakeAccess(steps, options.accessFailure);
  const reports: number[] = [];
  const parts: PreparedAudioJobParts = {
    access: access.access,
    cache: cache.cache,
    openAudioSamples: () => {
      seam.state.opened += 1;
      return seam.samples;
    },
  };
  return {
    steps,
    seam,
    cache,
    access,
    parts,
    reports,
    lags,
    run: (input: PreparedAudioJobInput = INPUT) =>
      settle(
        createPreparedAudioJobWith(parts, input).run(steps.controller.signal, (fraction) =>
          reports.push(fraction),
        ),
      ),
  };
}

type Rig = ReturnType<typeof rig>;

/** The planes of a stored file, the header checked. */
function readEntry(bytes: Uint8Array): { frames: number; left: Float32Array; right: Float32Array } {
  const header = parsePcm1Header(bytes, bytes.length);
  if (!header.ok) throw new Error(`the stored file is invalid: ${header.problem}`);
  const interleaved = new Float32Array(header.frames * 2);
  decodePcm1Samples(bytes.subarray(HEADER_BYTES), interleaved);
  return {
    frames: header.frames,
    left: Float32Array.from({ length: header.frames }, (_, i) => interleaved[i * 2] ?? NaN),
    right: Float32Array.from({ length: header.frames }, (_, i) => interleaved[i * 2 + 1] ?? NaN),
  };
}

function storedOf(r: Rig): Uint8Array {
  const stored = r.cache.entries.get(INPUT.fingerprint);
  if (!stored) throw new Error('nothing was stored');
  return stored;
}

function expectSettledClean(r: Rig): void {
  expect(r.seam.state.closed).toBe(r.seam.state.opened);
  expect(r.access.state.readersOpen).toBe(0);
  expect(r.seam.state.overlaps).toBe(0);
  for (const writer of r.cache.writers) expect(writer.aborted || writer.closed).toBe(true);
}

function expectStoredEquals(r: Rig, track: DecodedTrack, duration: Micros): void {
  const stored = readEntry(storedOf(r));
  const expected = expectedFrames(track, duration);
  expect(stored.frames).toBe(expected.left.length);
  expect(firstDifference(stored.left, expected.left)).toBe(-1);
  expect(firstDifference(stored.right, expected.right)).toBe(-1);
}

const TRACK_48K: DecodedTrack = {
  rate: 48_000,
  channels: 2,
  t0: 0,
  total: 4_800,
  chunkFrames: 1_000,
};
/** 4 800 input frames at 48 kHz. */
const DURATION_100_MS = 100_000;

describe('a prepared-audio job: trimming (AT1) at 48 kHz, where the output is the input', () => {
  it.each([
    ['exact', 0, 4_800],
    ['300 frames of padding dropped', 0, 5_100],
    ['short by 1 frame, filled with silence', 0, 4_799],
    [`short by exactly ${MAX_AUDIO_SHORTFALL_FRAMES}, filled with silence`, 0, 704],
    ['a priming of 480 frames dropped, exact', -10_000, 4_800 + 480],
    ['a priming of 480 frames dropped, with padding', -10_000, 5_400],
    ['a priming of 480 frames dropped, short by 380', -10_000, 4_800 + 100],
    ['a priming of 1 440 frames dropped across chunks', -30_000, 4_800 + 1_440],
    ['a late start of 480 frames, silence in front, the rest dropped', 10_000, 4_800],
    ['a late start of 480 frames, short by 100', 10_000, 4_800 - 480 - 100],
    ['a late start of 480 frames, short by exactly 4096', 10_000, 4_800 - 480 - 4_096],
    ['a late start past the duration: all silence', 200_000, 4_800],
  ])('%s', async (_label, t0, total) => {
    const track = { ...TRACK_48K, t0, total };
    const r = rig({ track, duration: DURATION_100_MS });

    const outcome = await r.run();

    expect(outcome).toMatchObject({
      status: 'done',
      output: { audio: 'prepared', frames: 4_800, cached: false },
    });
    expectStoredEquals(r, track, DURATION_100_MS);
    expectSettledClean(r);
  });

  it.each([
    ['short by 4097', 0, 703],
    ['a late start of 480 frames, short by 4097', 10_000, 223],
    ['a priming of 480 frames dropped, short by 4097', -10_000, 1_183],
    ['a priming longer than the track', -300_000, 4_800],
    ['nothing decoded in a track of 100 ms', 0, 0],
  ])('fails source-unavailable and stores nothing: %s', async (_label, t0, total) => {
    const track = { ...TRACK_48K, t0, total };
    const r = rig({ track, duration: DURATION_100_MS });

    const outcome = await r.run();

    expect(outcome).toMatchObject({ status: 'failed', code: 'source-unavailable' });
    expect(r.cache.entries.size).toBe(0);
    expectSettledClean(r);
  });

  it('rounds the duration and a late start half up in integers, at a rate where a tie occurs', async () => {
    // 44 100 Hz × 1.005 s = 44 320.5 frames; × 5 ms = 220.5 frames.
    const track = { rate: 44_100, channels: 2, t0: 5_000, total: 44_400, chunkFrames: 1_024 };
    const r = rig({ track, duration: 1_005_000 });

    const outcome = await r.run();

    expect(outcome).toMatchObject({ status: 'done' });
    expect(readEntry(storedOf(r)).frames).toBe(resampledLength(44_321, 44_100));
    expect(readEntry(storedOf(r)).frames).not.toBe(resampledLength(44_320, 44_100));
    expectStoredEquals(r, track, 1_005_000);
  });
});

/** A decoded chunk of stereo placed by its timestamp at input frame `at`, holding frames `from` to `from + count` of the signal. */
interface Placed {
  readonly at: number;
  readonly from: number;
  readonly count: number;
}

function placedChunk(spec: Placed, rate: number): DecodedAudioChunk {
  const planes = [0, 1].map((channel) =>
    Float32Array.from({ length: spec.count }, (_, i) => signal(channel, spec.from + i)),
  );
  return {
    timestamp: Math.round((spec.at * 1_000_000) / rate),
    sampleRate: rate,
    channels: 2,
    frames: spec.count,
    planes,
  };
}

function placedRig(specs: readonly Placed[], duration: Micros, rate = 48_000) {
  return rig({
    track: { ...TRACK_48K, rate },
    duration,
    chunks: (index) => {
      const placed = specs[index];
      return placed === undefined ? undefined : placedChunk(placed, rate);
    },
  });
}

type Piece = { readonly zeros: number } | { readonly from: number; readonly count: number };

const silence = (count: number): Piece => ({ zeros: count });
const decoded = (from: number, count: number): Piece => ({ from, count });

function expectLayout(r: Rig, pieces: readonly Piece[]): void {
  const plane = (channel: number): Float32Array =>
    Float32Array.from(
      pieces.flatMap((piece) =>
        'zeros' in piece
          ? Array.from({ length: piece.zeros }, () => 0)
          : Array.from({ length: piece.count }, (_, i) => signal(channel, piece.from + i)),
      ),
    );
  const stored = readEntry(storedOf(r));
  expect(stored.frames).toBe(plane(0).length);
  expect(firstDifference(stored.left, plane(0))).toBe(-1);
  expect(firstDifference(stored.right, plane(1))).toBe(-1);
  expectSettledClean(r);
}

const DURATION_200_MS = 200_000;

describe('a prepared-audio job: chunks at their timestamps (AT1) at 48 kHz', () => {
  it('keeps the tolerance at one frame', () => {
    expect(CHUNK_TIMESTAMP_TOLERANCE_FRAMES).toBe(1);
  });

  it.each([
    [
      'a gap of 2 frames filled with 2 zeros',
      [
        { at: 0, from: 0, count: 1_000 },
        { at: 1_002, from: 1_000, count: 3_798 },
      ],
      DURATION_100_MS,
      [decoded(0, 1_000), silence(2), decoded(1_000, 3_798)],
    ],
    [
      'a gap of 4 097 frames filled with 4 097 zeros, not a failure',
      [
        { at: 0, from: 0, count: 1_000 },
        { at: 5_097, from: 1_000, count: 4_503 },
      ],
      DURATION_200_MS,
      [decoded(0, 1_000), silence(4_097), decoded(1_000, 4_503)],
    ],
    [
      'an overlap of 2 frames dropped from the later chunk',
      [
        { at: 0, from: 0, count: 1_000 },
        { at: 998, from: 1_000, count: 3_802 },
      ],
      DURATION_100_MS,
      [decoded(0, 1_000), decoded(1_002, 3_800)],
    ],
    [
      'a chunk wholly inside the frames fed dropped whole',
      [
        { at: 0, from: 0, count: 2_000 },
        { at: 500, from: 2_000, count: 1_000 },
        { at: 2_000, from: 3_000, count: 2_800 },
      ],
      DURATION_100_MS,
      [decoded(0, 2_000), decoded(3_000, 2_800)],
    ],
    [
      'a gap of exactly 1 frame ignored: contiguous, no zero',
      [
        { at: 0, from: 0, count: 1_000 },
        { at: 1_001, from: 1_000, count: 3_800 },
      ],
      DURATION_100_MS,
      [decoded(0, 1_000), decoded(1_000, 3_800)],
    ],
    [
      'an overlap of exactly 1 frame ignored: contiguous, no frame dropped',
      [
        { at: 0, from: 0, count: 1_000 },
        { at: 999, from: 1_000, count: 3_800 },
      ],
      DURATION_100_MS,
      [decoded(0, 1_000), decoded(1_000, 3_800)],
    ],
    [
      'a first chunk one frame before 0: that frame dropped, with no tolerance',
      [{ at: -1, from: 0, count: 4_801 }],
      DURATION_100_MS,
      [decoded(1, 4_800)],
    ],
    [
      'a first chunk one frame after 0: one leading zero, with no tolerance',
      [{ at: 1, from: 0, count: 4_799 }],
      DURATION_100_MS,
      [silence(1), decoded(0, 4_799)],
    ],
    [
      'a drift of one frame per chunk ignored at one frame and corrected once it passes one',
      [
        { at: 0, from: 0, count: 1_000 },
        { at: 1_001, from: 1_000, count: 1_000 },
        { at: 2_002, from: 2_000, count: 1_000 },
        { at: 3_003, from: 3_000, count: 1_000 },
        { at: 4_004, from: 4_000, count: 1_000 },
      ],
      DURATION_100_MS,
      [decoded(0, 2_000), silence(2), decoded(2_000, 2_000), silence(2), decoded(4_000, 796)],
    ],
    [
      'a gap reaching past the end: zeros stop at the end, later frames dropped, no failure',
      [
        { at: 0, from: 0, count: 1_000 },
        { at: 6_000, from: 1_000, count: 1_000 },
        { at: 7_000, from: 2_000, count: 1_000 },
      ],
      DURATION_100_MS,
      [decoded(0, 1_000), silence(3_800)],
    ],
    [
      'a second chunk before 0 after a first before 0: its frames before 0 dropped, no zero',
      [
        { at: -1_000, from: 0, count: 500 },
        { at: -500, from: 500, count: 800 },
        { at: 300, from: 1_300, count: 4_500 },
      ],
      DURATION_100_MS,
      [decoded(1_000, 300), decoded(1_300, 4_500)],
    ],
    [
      'a gap before 0 after a first chunk before 0: no zero written before 0',
      [
        { at: -1_000, from: 0, count: 500 },
        { at: -400, from: 500, count: 700 },
        { at: 300, from: 1_200, count: 4_500 },
      ],
      DURATION_100_MS,
      [decoded(900, 300), decoded(1_200, 4_500)],
    ],
    [
      'a gap that reaches from before 0 past it: zeros only from 0',
      [
        { at: -1_000, from: 0, count: 500 },
        { at: 100, from: 500, count: 4_700 },
      ],
      DURATION_100_MS,
      [silence(100), decoded(500, 4_700)],
    ],
    [
      'an end short by exactly 4 096 frames after a gap, filled with zeros',
      [
        { at: 0, from: 0, count: 1_000 },
        { at: 1_500, from: 1_000, count: 4_004 },
      ],
      DURATION_200_MS,
      [decoded(0, 1_000), silence(500), decoded(1_000, 4_004), silence(4_096)],
    ],
    [
      'a chunk wholly before 0, then one a frame after where it ends: contiguous from 0, no zero',
      [
        { at: -1_000, from: 0, count: 1_000 },
        { at: 1, from: 1_000, count: 4_800 },
      ],
      DURATION_100_MS,
      [decoded(1_000, 4_800)],
    ],
    [
      'a chunk wholly before 0, then one a frame after where it ends, still before 0: contiguous, nothing shifted',
      [
        { at: -1_000, from: 0, count: 500 },
        { at: -499, from: 500, count: 5_300 },
      ],
      DURATION_100_MS,
      [decoded(1_000, 4_800)],
    ],
    [
      'a chunk partly before 0, then one a frame after where it ends: contiguous, no zero',
      [
        { at: -1_000, from: 0, count: 1_500 },
        { at: 501, from: 1_500, count: 4_300 },
      ],
      DURATION_100_MS,
      [decoded(1_000, 500), decoded(1_500, 4_300)],
    ],
  ] as [string, Placed[], Micros, Piece[]][])('%s', async (_label, specs, duration, pieces) => {
    const r = placedRig(specs, duration);

    const outcome = await r.run();

    expect(outcome).toMatchObject({ status: 'done', output: { audio: 'prepared' } });
    expectLayout(r, pieces);
  });

  it.each([
    [
      'an end short by 4 097 frames after a gap',
      [
        { at: 0, from: 0, count: 1_000 },
        { at: 1_500, from: 1_000, count: 4_003 },
      ],
    ],
    [
      'timestamps that jump back to 0 midway, the rest dropped as overlap',
      [
        { at: 0, from: 0, count: 1_000 },
        { at: 1_000, from: 1_000, count: 1_000 },
        { at: 0, from: 2_000, count: 1_000 },
        { at: 1_000, from: 3_000, count: 1_000 },
      ],
    ],
  ] as [string, Placed[]][])(
    'fails source-unavailable and stores nothing for %s',
    async (_label, specs) => {
      const r = placedRig(specs, DURATION_200_MS);

      const outcome = await r.run();

      expect(outcome).toMatchObject({ status: 'failed', code: 'source-unavailable' });
      expect(r.cache.entries.size).toBe(0);
      expectSettledClean(r);
    },
  );

  it('places the truncated timestamps of 1 024-frame chunks at 44.1 kHz as back to back, inserting nothing', async () => {
    const track = { rate: 44_100, channels: 2, t0: 0, total: 20_480, chunkFrames: 1_024 };
    const duration = Math.round((20_480 * 1_000_000) / 44_100);
    const r = rig({
      track,
      duration,
      chunks: (index) => {
        const chunk = chunkAt(track, index);
        return chunk && { ...chunk, timestamp: Math.floor((index * 1_024 * 1_000_000) / 44_100) };
      },
    });

    await r.run();

    expectStoredEquals(r, track, duration);
  });

  it('feeds a gap of more than three seconds in slices that each give at most about one second', async () => {
    const duration = Math.round((152_000 * 1_000_000) / 44_100);
    const r = placedRig(
      [
        { at: 0, from: 0, count: 1_000 },
        { at: 151_000, from: 1_000, count: 1_000 },
      ],
      duration,
      44_100,
    );
    pushed.largest = 0;

    await r.run();

    const stored = readEntry(storedOf(r));
    expect(stored.frames).toBe(resampledLength(152_000, 44_100));
    expect(stored.left.subarray(1_300, 164_000).every((value) => value === 0)).toBe(true);
    expect(stored.left.subarray(165_000).some((value) => value !== 0)).toBe(true);
    expect(pushed.largest).toBeGreaterThan(0);
    expect(pushed.largest).toBeLessThanOrEqual(48_000 + 64);
  });
});

describe('a prepared-audio job: a duration or a timestamp that is no whole number of microseconds (G7)', () => {
  it.each([
    ['-1', -1],
    ['NaN', NaN],
    ['+Infinity', Infinity],
    ['-Infinity', -Infinity],
    ['1.5', 1.5],
  ])('fails source-unavailable for a duration of %s, storing nothing', async (_label, duration) => {
    const r = rig({ track: TRACK_48K, duration });

    const outcome = await r.run();

    expect(outcome).toMatchObject({ status: 'failed', code: 'source-unavailable' });
    expect(r.cache.state.begins).toBe(0);
    expect(r.cache.entries.size).toBe(0);
    expectSettledClean(r);
  });

  it.each([
    ['NaN', NaN],
    ['+Infinity', Infinity],
    ['-Infinity', -Infinity],
    ['1.5', 1.5],
  ])('fails source-unavailable for a chunk timestamp of %s', async (_label, timestamp) => {
    for (const bad of [0, 2]) {
      const r = rig({
        track: TRACK_48K,
        duration: DURATION_100_MS,
        chunks: (index) => {
          const chunk = chunkAt(TRACK_48K, index);
          return chunk && index === bad ? { ...chunk, timestamp } : chunk;
        },
      });

      const outcome = await r.run();

      expect(outcome).toMatchObject({ status: 'failed', code: 'source-unavailable' });
      expect(r.cache.entries.size).toBe(0);
      expectSettledClean(r);
    }
  });
});

describe('a prepared-audio job: rates and channels (RS, CH)', () => {
  it.each([
    ['44.1 kHz stereo', 44_100, 2, 0, 9_500, 200_000],
    ['44.1 kHz mono with a priming', 44_100, 1, -5_000, 9_500, 200_000],
    ['22.05 kHz mono', 22_050, 1, 0, 4_500, 200_000],
    ['8 kHz stereo', 8_000, 2, 0, 1_700, 200_000],
    ['96 kHz stereo with a late start', 96_000, 2, 1_000, 19_300, 200_000],
    ['192 kHz stereo', 192_000, 2, 0, 38_500, 200_000],
    ['32 kHz, six channels: the first two', 32_000, 6, 0, 6_500, 200_000],
  ])('%s', async (_label, rate, channels, t0, total, duration) => {
    const track = { rate, channels, t0, total, chunkFrames: 1_024 };
    const r = rig({ track, duration });

    const outcome = await r.run();

    expect(outcome).toMatchObject({ status: 'done' });
    expectStoredEquals(r, track, duration);
    expectSettledClean(r);
  });

  it('copies one channel to both at full level, bit for bit', async () => {
    const track = { ...TRACK_48K, channels: 1 };
    const r = rig({ track, duration: DURATION_100_MS });

    await r.run();

    const stored = readEntry(storedOf(r));
    expect(firstDifference(stored.left, stored.right)).toBe(-1);
    expect(stored.left[0]).toBe(signal(0, 0));
    expect(stored.left[4_799]).toBe(signal(0, 4_799));
  });

  it('keeps the first two of six channels and ignores the rest', async () => {
    const track = { ...TRACK_48K, channels: 6 };
    const r = rig({ track, duration: DURATION_100_MS });

    await r.run();

    const stored = readEntry(storedOf(r));
    expect(stored.left[7]).toBe(signal(0, 7));
    expect(stored.right[7]).toBe(signal(1, 7));
  });

  it('writes a chunk of more than three seconds in blocks of at most one second', async () => {
    const track = { rate: 48_000, channels: 2, t0: 0, total: 150_000, chunkFrames: 150_000 };
    const r = rig({ track, duration: 3_125_000 });

    await r.run();

    expectStoredEquals(r, track, 3_125_000);
    const sizes = r.cache.writers.flatMap((writer) => writer.writes.map((write) => write.length));
    expect(sizes.every((size) => size <= BLOCK_BYTES)).toBe(true);
    expect(sizes.length).toBe(1 + 4);
  });

  it('resamples a chunk of more than three seconds in slices that each give at most about one second', async () => {
    const track = { rate: 44_100, channels: 2, t0: 0, total: 150_000, chunkFrames: 150_000 };
    const duration = Math.round((150_000 * 1_000_000) / 44_100);
    const r = rig({ track, duration });
    pushed.largest = 0;

    await r.run();

    expect(pushed.largest).toBeGreaterThan(0);
    expect(pushed.largest).toBeLessThanOrEqual(48_000 + 64);
    expectStoredEquals(r, track, duration);
  });

  it.each([
    ['a rate that changes', (c: DecodedAudioChunk) => ({ ...c, sampleRate: 44_100 })],
    [
      'a channel count that changes',
      (c: DecodedAudioChunk) => ({
        ...c,
        channels: 1,
        planes: [c.planes[0] ?? new Float32Array(0)],
      }),
    ],
  ])(
    'fails source-unavailable for %s within the track, storing nothing',
    async (_label, change) => {
      const base: DecodedTrack = { ...TRACK_48K, total: 4_800 };
      const r = rig({
        track: base,
        duration: DURATION_100_MS,
        chunks: (index) => {
          const chunk = chunkAt(base, index);
          return chunk && index === 3 ? change(chunk) : chunk;
        },
      });

      const outcome = await r.run();

      expect(outcome).toMatchObject({ status: 'failed', code: 'source-unavailable' });
      expect(r.cache.writers).toHaveLength(1);
      expect(r.cache.writers[0]?.aborted).toBe(true);
      expect(r.cache.entries.size).toBe(0);
      expectSettledClean(r);
    },
  );

  it.each([
    ['7 999 Hz', 7_999, 2],
    ['384 001 Hz', 384_001, 2],
    ['44 100.5 Hz', 44_100.5, 2],
    ['no channels', 48_000, 0],
  ])('fails source-unavailable before storing anything for %s', async (_label, rate, channels) => {
    const r = rig({
      track: TRACK_48K,
      duration: DURATION_100_MS,
      chunks: (index) =>
        index === 0
          ? { timestamp: 0, sampleRate: rate, channels, frames: 10, planes: [] }
          : undefined,
    });

    const outcome = await r.run();

    expect(outcome).toMatchObject({ status: 'failed', code: 'source-unavailable' });
    expect(r.cache.state.begins).toBe(0);
    expectSettledClean(r);
  });
});

describe('a prepared-audio job: the answers (AJ2 to AJ4, AJ6)', () => {
  it('answers a hit without opening the asset or a decoder', async () => {
    const hit = { location: `${AREA_PREFIX}pcm1-x.pcm`, size: 32 + 96_000 * 8, frames: 96_000 };
    const r = rig({ track: TRACK_48K, duration: DURATION_100_MS }, { cache: { hit } });

    const outcome = await r.run();

    expect(outcome).toEqual({
      status: 'done',
      output: { audio: 'prepared', location: hit.location, frames: 96_000, cached: true },
    });
    expect(r.access.state.opens).toBe(0);
    expect(r.seam.state.opened).toBe(0);
    expect(r.cache.state.begins).toBe(0);
    expect(r.reports).toEqual([1]);
  });

  it('answers a file with no audio track as none: nothing stored, nothing begun, no failure', async () => {
    const r = rig({ track: TRACK_48K, duration: DURATION_100_MS, audio: false });

    const outcome = await r.run();

    expect(outcome).toEqual({ status: 'done', output: { audio: 'none' } });
    expect(r.cache.state.begins).toBe(0);
    expect(r.seam.state.nexts).toBe(0);
    expectSettledClean(r);
  });

  it('fails source-unavailable naming the codec when it cannot be decoded here, decoding nothing', async () => {
    const r = rig({ track: TRACK_48K, duration: DURATION_100_MS, canDecode: false, codec: 'ac3' });

    const outcome = await r.run();

    expect(outcome).toMatchObject({
      status: 'failed',
      code: 'source-unavailable',
      message: expect.stringContaining('ac3'),
    });
    expect(r.seam.state.nexts).toBe(0);
    expect(r.cache.state.begins).toBe(0);
    expectSettledClean(r);
  });

  it('fails source-unavailable for a track with no length', async () => {
    const r = rig({ track: TRACK_48K, duration: 0 });

    expect(await r.run()).toMatchObject({ status: 'failed', code: 'source-unavailable' });
    expect(r.cache.state.begins).toBe(0);
    expectSettledClean(r);
  });

  it('fails source-unavailable when the asset cannot be opened, naming the code', async () => {
    const r = rig(
      { track: TRACK_48K, duration: DURATION_100_MS },
      { accessFailure: { code: 'not-found', message: 'gone' } },
    );

    expect(await r.run()).toMatchObject({
      status: 'failed',
      code: 'source-unavailable',
      message: 'not-found: gone',
    });
    expect(r.seam.state.opened).toBe(0);
  });

  it('fails source-unavailable when the decoder throws midway, aborting the writer', async () => {
    const r = rig({
      track: TRACK_48K,
      duration: DURATION_100_MS,
      failNextAt: { call: 3, error: new Error('the decoder died') },
    });

    const outcome = await r.run();

    expect(outcome).toMatchObject({
      status: 'failed',
      code: 'source-unavailable',
      message: expect.stringContaining('the decoder died'),
    });
    expect(r.cache.writers[0]?.aborted).toBe(true);
    expect(r.cache.entries.size).toBe(0);
    expectSettledClean(r);
  });

  it('fails failed when the cache cannot begin an entry', async () => {
    const r = rig({ track: TRACK_48K, duration: DURATION_100_MS }, { cache: { failBegin: true } });

    expect(await r.run()).toMatchObject({ status: 'failed', code: 'failed' });
    expectSettledClean(r);
  });

  it('fails failed when a write fails, the writer already aborted, and writes no more', async () => {
    const track = { ...TRACK_48K, total: 150_000 };
    const r = rig(
      { track: { ...track, chunkFrames: 150_000 }, duration: 3_125_000 },
      { cache: { failWriteAt: 2 } },
    );

    const outcome = await r.run();

    expect(outcome).toMatchObject({ status: 'failed', code: 'failed' });
    expect(r.cache.writers[0]?.writes).toHaveLength(2);
    expect(r.cache.writers[0]?.aborted).toBe(true);
    expect(r.cache.entries.size).toBe(0);
    expectSettledClean(r);
  });

  it('treats a cache lookup that fails as a miss', async () => {
    const r = rig({ track: TRACK_48K, duration: DURATION_100_MS }, { cache: { failGet: true } });

    expect(await r.run()).toMatchObject({ status: 'done', output: { cached: false } });
  });

  it.each([
    ['an empty location', { ...INPUT, location: '' }],
    ['a fingerprint of another form', { ...INPUT, fingerprint: 'fp1-12' }],
  ])('fails invalid-input for %s before any call', async (_label, input) => {
    const r = rig({ track: TRACK_48K, duration: DURATION_100_MS });

    expect(await r.run(input)).toMatchObject({ status: 'failed', code: 'invalid-input' });
    expect(r.steps.count).toBe(0);
  });
});

describe('a prepared-audio job: the file (PF4, AJ5, AJ8)', () => {
  it('writes the header first, then samples in positioned writes of at most one second, in order', async () => {
    const track = { rate: 48_000, channels: 2, t0: 0, total: 150_000, chunkFrames: 4_000 };
    const r = rig({ track, duration: 3_125_000 });

    await r.run();

    const { writes } = r.cache.writers[0] ?? { writes: [] };
    expect(writes[0]).toEqual({ position: 0, length: HEADER_BYTES });
    expect(writes.slice(1)).toEqual([
      { position: HEADER_BYTES, length: BLOCK_BYTES },
      { position: HEADER_BYTES + BLOCK_BYTES, length: BLOCK_BYTES },
      { position: HEADER_BYTES + 2 * BLOCK_BYTES, length: BLOCK_BYTES },
      { position: HEADER_BYTES + 3 * BLOCK_BYTES, length: 6_000 * 8 },
    ]);
    expect(storedOf(r).length).toBe(HEADER_BYTES + 150_000 * 8);
  });

  it('reports the frames written over the frames to write, never decreasing, ending at 1', async () => {
    const track = { rate: 48_000, channels: 2, t0: 0, total: 150_000, chunkFrames: 4_000 };
    const r = rig({ track, duration: 3_125_000 });

    await r.run();

    expect(r.reports).toEqual([48_000 / 150_000, 96_000 / 150_000, 144_000 / 150_000, 1, 1]);
  });

  it('holds about one chunk and one output block however long the track is', async () => {
    const track = { rate: 44_100, channels: 2, t0: 0, total: 700_000, chunkFrames: 1_024 };
    const duration = Math.round((700_000 * 1_000_000) / 44_100);
    const r = rig({ track, duration });

    await r.run();

    expect(r.seam.state.nexts).toBe(Math.ceil(700_000 / 1_024) + 1);
    // Output made from the chunks pulled so far, and not yet written, stays under one block.
    expect(Math.max(...r.lags)).toBeLessThan(48_000 + 64);
    const sizes = r.cache.writers[0]?.writes.map((write) => write.length) ?? [];
    expect(Math.max(...sizes)).toBeLessThanOrEqual(BLOCK_BYTES);
    expectStoredEquals(r, track, duration);
  }, 60_000);
});

describe('a prepared-audio job: stopping (AJ6, AJ7, AJ9)', () => {
  const track: DecodedTrack = {
    rate: 44_100,
    channels: 2,
    t0: 0,
    total: 110_000,
    chunkFrames: 9_000,
  };
  const duration = Math.round((110_000 * 1_000_000) / 44_100);

  it('leaves no entry and closes the decoder and the reader, whichever awaited call the abort arrives in', async () => {
    const baseline = rig({ track, duration });
    await baseline.run();
    const steps = baseline.steps.count;
    expect(steps).toBeGreaterThan(20);

    const problems: string[] = [];
    for (let abortAt = 1; abortAt <= steps; abortAt++) {
      const r = rig({ track, duration }, { abortAt });

      const outcome = await r.run();

      if (outcome.status === 'done') {
        if (r.cache.entries.size !== 1) problems.push(`${abortAt}: done without an entry`);
        else if (readEntry(storedOf(r)).frames === 0) problems.push(`${abortAt}: empty entry`);
      } else {
        if (outcome.code !== 'aborted') problems.push(`${abortAt}: failed ${outcome.code}`);
        if (r.cache.entries.size !== 0) problems.push(`${abortAt}: an entry remains`);
        if (r.steps.count !== abortAt)
          problems.push(`${abortAt}: went on to call ${r.steps.count}`);
      }
      if (r.seam.state.closed !== r.seam.state.opened) problems.push(`${abortAt}: decoder open`);
      if (r.access.state.readersOpen !== 0) problems.push(`${abortAt}: reader open`);
      if (r.seam.state.overlaps !== 0) problems.push(`${abortAt}: overlapping calls`);
      for (const writer of r.cache.writers) {
        if (!writer.aborted && !writer.closed) problems.push(`${abortAt}: a writer left open`);
        if (writer.aborted && writer.closed)
          problems.push(`${abortAt}: a writer aborted and closed`);
      }
    }

    expect(problems).toEqual([]);
  });

  it('is aborted, not failed, when the signal fired before the run', async () => {
    const r = rig({ track, duration });
    r.steps.controller.abort();

    expect(await r.run()).toMatchObject({ status: 'failed', code: 'aborted' });
    expect(r.steps.count).toBe(0);
  });

  it('fails job-timeout after 10 minutes, and the run then aborts its writer and closes its decoder', async () => {
    class ManualTimers implements SchedulerTimers {
      private nextId = 1;
      private readonly pending = new Map<number, () => void>();
      now = (): number => 0;
      setTimeout(callback: () => void): unknown {
        this.pending.set(this.nextId, callback);
        this.nextId += 1;
        return this.nextId - 1;
      }
      clearTimeout(handle: unknown): void {
        this.pending.delete(handle as number);
      }
      fireAll(): void {
        for (const callback of [...this.pending.values()]) callback();
      }
    }
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const r = rig({ track, duration, gateNextAt: { call: 3, gate } });
    const timers = new ManualTimers();
    const scheduler = createJobScheduler({ timers });
    const submitted = createPreparedAudioJobWith(r.parts, INPUT);
    expect(submitted.timeoutMs).toBe(PREPARED_AUDIO_JOB_TIMEOUT_MS);
    expect(PREPARED_AUDIO_JOB_TIMEOUT_MS).toBe(600_000);

    const job = scheduler.submit(submitted);
    for (let k = 0; k < 1_000 && r.seam.state.nexts < 3; k++) await Promise.resolve();
    timers.fireAll();
    const outcome = await job.outcome;
    release();
    for (let k = 0; k < 1_000 && r.seam.state.closed === 0; k++) await Promise.resolve();
    for (let k = 0; k < 20; k++) await Promise.resolve();
    scheduler.dispose();

    expect(outcome).toMatchObject({ status: 'failed', code: 'job-timeout' });
    expect(r.cache.writers).toHaveLength(1);
    expect(r.cache.writers[0]?.aborted).toBe(true);
    expect(r.cache.entries.size).toBe(0);
    expect(r.seam.state.closed).toBe(1);
    expect(r.access.state.readersOpen).toBe(0);
  });
});

describe('the prepared-audio job key (AJ1)', () => {
  it('is one key per fingerprint, whatever the location', () => {
    const a = preparedAudioJobKey(INPUT);
    const b = preparedAudioJobKey({ ...INPUT, location: 'memory:media/copy.m4a' });
    const c = preparedAudioJobKey({ ...INPUT, fingerprint: fp(2) });

    expect(a).toBe(b);
    expect(a).not.toBe(c);
    expect(a).toBe(JSON.stringify(['prepared-audio', fp(1)]));
  });
});

describe('a prepared-audio job over the real cache', () => {
  const track: DecodedTrack = {
    rate: 44_100,
    channels: 2,
    t0: 0,
    total: 60_000,
    chunkFrames: 1_024,
  };
  const duration = Math.round((60_000 * 1_000_000) / 44_100);

  function realRig(platform: FakePlatform, parts: Pick<PreparedAudioJobParts, 'openAudioSamples'>) {
    return async (signal: AbortSignal) => {
      const opened = await openPreparedAudioCache({
        appPaths: platform.appPaths,
        access: platform.mediaAccess,
        locks: () => undefined,
      });
      if (!opened.ok) throw new Error(opened.failure.message);
      const job = createPreparedAudioJobWith(
        { access: platform.mediaAccess, cache: opened.value, ...parts },
        { location: 'memory:media/song.m4a', fingerprint: fp(7) },
      );
      try {
        return await settle(job.run(signal, () => undefined));
      } finally {
        await opened.value.dispose();
      }
    };
  }

  function areaFiles(platform: FakePlatform): string[] {
    return [...platform.memory.files.keys()]
      .filter((location) => location.startsWith(AREA_PREFIX))
      .map((location) => location.slice(AREA_PREFIX.length))
      .filter((name) => !name.startsWith('index-'));
  }

  function seamOf(): {
    openAudioSamples: PreparedAudioJobParts['openAudioSamples'];
    opened: () => number;
  } {
    const steps: Steps = { count: 0, abortAt: undefined, controller: new AbortController() };
    const seam = createFakeSeam(steps, { track, duration }, () => undefined);
    return {
      openAudioSamples: () => {
        seam.state.opened += 1;
        return seam.samples;
      },
      opened: () => seam.state.opened,
    };
  }

  async function mediaAt(platform: FakePlatform): Promise<void> {
    platform.memory.files.set('memory:media/song.m4a', {
      bytes: new Uint8Array(1_000),
      modified: 1,
    });
  }

  it('stores a valid file, and a second job is a hit that opens no decoder', async () => {
    const platform = createFakePlatform();
    await mediaAt(platform);
    const seam = seamOf();
    const run = realRig(platform, seam);

    const first = await run(new AbortController().signal);
    const second = await run(new AbortController().signal);

    const frames = resampledLength(Math.round((duration * 44_100) / 1_000_000), 44_100);
    expect(first).toMatchObject({
      status: 'done',
      output: { audio: 'prepared', frames, cached: false },
    });
    expect(second).toMatchObject({
      status: 'done',
      output: { audio: 'prepared', frames, cached: true },
    });
    expect(seam.opened()).toBe(1);
    const name = areaFiles(platform);
    expect(name).toHaveLength(1);
    const bytes =
      platform.memory.files.get(AREA_PREFIX + (name[0] ?? ''))?.bytes ?? new Uint8Array(0);
    const stored = readEntry(bytes);
    const expected = expectedFrames(track, duration);
    expect(firstDifference(stored.left, expected.left)).toBe(-1);
    expect(firstDifference(stored.right, expected.right)).toBe(-1);
  });

  it('leaves no entry and no staged file after an abort, at 12 seeded points', async () => {
    const problems: string[] = [];
    for (let abortAfter = 0; abortAfter < 12; abortAfter++) {
      const platform = createFakePlatform();
      await mediaAt(platform);
      const controller = new AbortController();
      const steps: Steps = { count: 0, abortAt: undefined, controller };
      const seam = createFakeSeam(steps, { track, duration }, () => undefined);
      const original = seam.samples.next;
      let calls = 0;
      const stopping: AudioSamples = {
        ...seam.samples,
        async next() {
          calls += 1;
          if (calls === abortAfter * 5 + 1) controller.abort();
          return original();
        },
      };
      const run = realRig(platform, { openAudioSamples: () => stopping });

      const outcome = await run(controller.signal);

      if (outcome.status !== 'failed' || outcome.code !== 'aborted') {
        problems.push(`${abortAfter}: ${outcome.status}`);
      }
      if (areaFiles(platform).length !== 0) {
        problems.push(`${abortAfter}: left ${areaFiles(platform).join(', ')}`);
      }
    }

    expect(problems).toEqual([]);
  });
});

describe('createPreparedAudioJob', () => {
  it('builds a job with the key and the timeout, and fails a bad input only when run', async () => {
    const platform = createFakePlatform();
    const opened = await openPreparedAudioCache({
      appPaths: platform.appPaths,
      access: platform.mediaAccess,
      locks: () => undefined,
    });
    if (!opened.ok) throw new Error(opened.failure.message);

    const job = createPreparedAudioJob(
      { access: platform.mediaAccess, cache: opened.value },
      { location: '', fingerprint: 'nope' },
    );

    expect(job.timeoutMs).toBe(PREPARED_AUDIO_JOB_TIMEOUT_MS);
    expect(job.key).toBe(JSON.stringify(['prepared-audio', 'nope']));
    expect(await settle(job.run(new AbortController().signal, () => undefined))).toMatchObject({
      status: 'failed',
      code: 'invalid-input',
    });
    await opened.value.dispose();
  });
});
