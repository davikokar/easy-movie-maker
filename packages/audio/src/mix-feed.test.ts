import { asAssetId, asClipId } from '@moviemaker/core';
import type { AudioSegment, GainRamp } from '@moviemaker/core';
import { describe, expect, it } from 'vitest';

import { createAudioMixer, createMixFeed } from './index';
import type {
  MixFeed,
  MixFillResult,
  MixPlan,
  MixSource,
  PreparedAudio,
  PreparedAudioFailureCode,
  PreparedAudioResult,
  PreparedAudioSource,
} from './index';
import { MAX_MIX_FRAME_END } from './mix-frames';

// ---------------------------------------------------------------------------------------------
// Plan builders: 125 µs is 6 frames, so the specs speak in frames that are multiples of 6
// ---------------------------------------------------------------------------------------------

function us(frames: number): number {
  if (frames % 6 !== 0) throw new Error(`${frames} frames are not a whole number of µs`);
  return (frames / 6) * 125;
}

interface SegmentSpec {
  readonly fingerprint: string;
  /** Output frames [from, to) the segment covers. */
  readonly from: number;
  readonly to: number;
  /** The source frame the segment's first frame reads. */
  readonly src: number;
  /** The source window's length in frames, when it is not the segment's. */
  readonly srcFrames?: number;
  readonly speed?: number;
  readonly level?: number;
  readonly ramps?: readonly GainRamp[];
}

function seg(spec: SegmentSpec): AudioSegment {
  const start = us(spec.from);
  const end = us(spec.to);
  const sourceIn = us(spec.src);
  return {
    kind: 'music',
    clipId: asClipId('clip'),
    assetId: asAssetId('asset'),
    fingerprint: spec.fingerprint,
    start,
    end,
    mapping: {
      in: sourceIn,
      out: sourceIn + (spec.srcFrames === undefined ? end - start : us(spec.srcFrames)),
      speed: spec.speed ?? 1,
    },
    pitch: 'preserve',
    gain: { level: spec.level ?? 1, ramps: spec.ramps ?? [] },
  };
}

function plan(...segments: AudioSegment[]): MixPlan {
  return { audio: segments };
}

// ---------------------------------------------------------------------------------------------
// The fake PreparedAudioSource: computed samples, counted calls, failures and delays on demand
// ---------------------------------------------------------------------------------------------

interface OpenCall {
  readonly fingerprint: string;
  readonly signal: AbortSignal | undefined;
}

interface ReadCall {
  readonly fingerprint: string;
  readonly start: number;
  readonly frames: number;
  readonly samples: Float32Array;
  readonly signal: AbortSignal | undefined;
}

interface FakeReader {
  readonly fingerprint: string;
  closeCalls: number;
}

interface FakeAudio {
  readonly source: PreparedAudioSource;
  readonly opens: OpenCall[];
  readonly reads: ReadCall[];
  readonly readers: FakeReader[];
  readonly behaviour: {
    /** Opens and reads wait for `release` instead of resolving on their own. */
    manual: boolean;
    /** A waiting call finishes normally when its signal aborts, as a reader that cannot cancel does. */
    ignoreSignal: boolean;
    /** A read in flight when its reader is closed throws instead of returning. */
    throwAfterClose: boolean;
    /** Every read throws this. */
    throwOnRead: Error | undefined;
  };
  failOpen(fingerprint: string, code: PreparedAudioFailureCode | undefined): void;
  /** Reads of `fingerprint` after its first `after` ones fail with `code`. */
  failRead(fingerprint: string, code: PreparedAudioFailureCode | undefined, after?: number): void;
  pending(): number;
  release(): void;
  sampleAt(fingerprint: string, frame: number, channel: number): number;
}

function seededSample(fingerprint: string, frame: number, channel: number): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < fingerprint.length; i += 1) {
    hash = Math.imul(hash ^ fingerprint.charCodeAt(i), 0x01000193);
  }
  hash = Math.imul(hash ^ (frame >>> 0), 0x9e3779b1);
  hash = Math.imul(hash ^ (channel + 1), 0xc2b2ae35);
  hash ^= hash >>> 15;
  hash = Math.imul(hash, 0x2c1b3c6d);
  hash ^= hash >>> 13;
  return Math.fround((hash >>> 0) / 4_294_967_296 - 0.5);
}

function failure<T>(code: PreparedAudioFailureCode, message: string): PreparedAudioResult<T> {
  return { ok: false, failure: { code, message } };
}

function createFakeAudio(preparedFrames: Readonly<Record<string, number>> = {}): FakeAudio {
  const opens: OpenCall[] = [];
  const reads: ReadCall[] = [];
  const readers: FakeReader[] = [];
  const behaviour: FakeAudio['behaviour'] = {
    manual: false,
    ignoreSignal: false,
    throwAfterClose: false,
    throwOnRead: undefined,
  };
  const openFailures = new Map<string, PreparedAudioFailureCode>();
  const readFailures = new Map<string, { code: PreparedAudioFailureCode; after: number }>();
  const queue: { release(): void }[] = [];

  function framesOf(fingerprint: string): number {
    return preparedFrames[fingerprint] ?? 10_000_000;
  }

  function sampleAt(fingerprint: string, frame: number, channel: number): number {
    return frame >= framesOf(fingerprint) ? 0 : seededSample(fingerprint, frame, channel);
  }

  function gate(signal: AbortSignal | undefined): Promise<'released' | 'aborted'> {
    if (!behaviour.ignoreSignal && signal?.aborted) return Promise.resolve('aborted');
    if (!behaviour.manual) return Promise.resolve('released');
    return new Promise((resolve) => {
      const entry = { release: () => resolve('released') };
      queue.push(entry);
      if (behaviour.ignoreSignal) return;
      signal?.addEventListener(
        'abort',
        () => {
          const at = queue.indexOf(entry);
          if (at >= 0) queue.splice(at, 1);
          resolve('aborted');
        },
        { once: true },
      );
    });
  }

  function createReader(record: FakeReader): PreparedAudio {
    const { fingerprint } = record;
    return {
      sampleRate: 48_000,
      channels: 2,
      frames: framesOf(fingerprint),
      async read(start, into, options) {
        if (record.closeCalls > 0) throw new Error('The prepared audio is closed');
        reads.push({
          fingerprint,
          start,
          frames: into.length / 2,
          samples: into,
          signal: options?.signal,
        });
        if (behaviour.throwOnRead !== undefined) throw behaviour.throwOnRead;
        if ((await gate(options?.signal)) === 'aborted') return failure('aborted', 'read aborted');
        if (record.closeCalls > 0 && behaviour.throwAfterClose) {
          throw new Error('The prepared audio was closed under a read');
        }
        const rule = readFailures.get(fingerprint);
        const earlier = reads.filter((call) => call.fingerprint === fingerprint).length - 1;
        if (rule !== undefined && earlier >= rule.after) {
          return failure(rule.code, `read of ${fingerprint}: ${rule.code}`);
        }
        const count = Math.min(into.length / 2, Math.max(0, framesOf(fingerprint) - start));
        for (let n = 0; n < into.length / 2; n += 1) {
          into[2 * n] = sampleAt(fingerprint, start + n, 0);
          into[2 * n + 1] = sampleAt(fingerprint, start + n, 1);
        }
        return { ok: true, value: count };
      },
      close() {
        record.closeCalls += 1;
      },
    };
  }

  const source: PreparedAudioSource = {
    async open(fingerprint, options) {
      opens.push({ fingerprint, signal: options?.signal });
      if ((await gate(options?.signal)) === 'aborted') return failure('aborted', 'open aborted');
      const code = openFailures.get(fingerprint);
      if (code !== undefined) return failure(code, `open of ${fingerprint}: ${code}`);
      const record: FakeReader = { fingerprint, closeCalls: 0 };
      readers.push(record);
      return { ok: true, value: createReader(record) };
    },
  };

  return {
    source,
    opens,
    reads,
    readers,
    behaviour,
    failOpen(fingerprint, code) {
      if (code === undefined) openFailures.delete(fingerprint);
      else openFailures.set(fingerprint, code);
    },
    failRead(fingerprint, code, after = 0) {
      if (code === undefined) readFailures.delete(fingerprint);
      else readFailures.set(fingerprint, { code, after });
    },
    pending: () => queue.length,
    release() {
      queue.shift()?.release();
    },
    sampleAt,
  };
}

function settle(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function openCount(fake: FakeAudio, fingerprint: string): number {
  return fake.opens.filter((call) => call.fingerprint === fingerprint).length;
}

function readCount(fake: FakeAudio, fingerprint: string): number {
  return fake.reads.filter((call) => call.fingerprint === fingerprint).length;
}

function distinctBuffers(reads: readonly ReadCall[]): number {
  return new Set(reads.map((call) => call.samples.buffer)).size;
}

function liveReaders(fake: FakeAudio, fingerprint: string): number {
  return fake.readers.filter((r) => r.fingerprint === fingerprint && r.closeCalls === 0).length;
}

function closeCalls(fake: FakeAudio): number[] {
  return fake.readers.map((reader) => reader.closeCalls);
}

// ---------------------------------------------------------------------------------------------
// Pulling and comparing
// ---------------------------------------------------------------------------------------------

// Samples a pull does not write keep this loud value, so a write past its answer is seen.
const POISON = 9;

interface Pulled {
  readonly held: number;
  readonly samples: Float32Array;
  readonly overrun: boolean;
}

function pulled(feed: MixSource, fingerprint: string, start: number, frames: number): Pulled {
  const into = new Float32Array(2 * frames + 8).fill(POISON);
  const held = feed.pull(fingerprint, start, frames, into);
  return {
    held,
    samples: into.slice(0, 2 * held),
    overrun: into.subarray(2 * held).some((value) => value !== POISON),
  };
}

function expectedSamples(
  fake: FakeAudio,
  fingerprint: string,
  start: number,
  frames: number,
): Float32Array {
  const samples = new Float32Array(2 * frames);
  for (let n = 0; n < frames; n += 1) {
    samples[2 * n] = fake.sampleAt(fingerprint, start + n, 0);
    samples[2 * n + 1] = fake.sampleAt(fingerprint, start + n, 1);
  }
  return samples;
}

/** Each differing sample as `index: actual vs expected`, at most 8, compared bit for bit. */
function differences(actual: Float32Array, expected: Float32Array): string[] {
  if (actual.length !== expected.length) return [`length ${actual.length} vs ${expected.length}`];
  const found: string[] = [];
  for (let i = 0; i < actual.length && found.length < 8; i += 1) {
    if (!Object.is(actual[i], expected[i])) found.push(`${i}: ${actual[i]} vs ${expected[i]}`);
  }
  return found;
}

/** Expects `frames` held from `start`, equal to the computed samples. */
function expectHeld(
  feed: MixSource,
  fake: FakeAudio,
  fingerprint: string,
  start: number,
  frames: number,
): void {
  const got = pulled(feed, fingerprint, start, frames);
  expect(got.held).toBe(frames);
  expect(got.overrun).toBe(false);
  expect(differences(got.samples, expectedSamples(fake, fingerprint, start, frames))).toEqual([]);
}

/** Expects `frames` held from `start`, every sample +0: silence, not missing. */
function expectSilenceHeld(
  feed: MixSource,
  fingerprint: string,
  start: number,
  frames: number,
): void {
  const got = pulled(feed, fingerprint, start, frames);
  expect(got.held).toBe(frames);
  expect(got.overrun).toBe(false);
  expect(differences(got.samples, new Float32Array(2 * frames))).toEqual([]);
}

// ---------------------------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------------------------

describe('createMixFeed: what a fill reads (FD1)', () => {
  // Segment [4 800, 9 600) reads source from 48 000: a shift of 43 200 frames.
  const base = { fingerprint: 'fp-a', from: 4800, to: 9600, src: 48000 };

  it.each([
    ['a range that starts inside the segment', seg(base), 4800, 2000, 48000, 2000],
    ['a range that starts before it: from its first frame', seg(base), 4000, 3000, 48000, 2200],
    [
      'a range that ends after it: at its last frame (9 600, source 52 800)',
      seg(base),
      8000,
      3000,
      51200,
      1600,
    ],
    [
      'a source window shorter than the segment: at source frame 50 400, timeline 7 200',
      seg({ ...base, srcFrames: 2400 }),
      4000,
      6000,
      48000,
      2400,
    ],
    [
      'a negative shift: segment [6 000, 12 000) over source frame 0 reads from 0',
      seg({ fingerprint: 'fp-a', from: 6000, to: 12000, src: 0 }),
      4000,
      3000,
      0,
      1000,
    ],
  ])('reads %s', async (_label, segment, start, frames, sourceStart, sourceFrames) => {
    const fake = createFakeAudio();
    const feed = createMixFeed(fake.source, { maxFrames: 10_000 });

    await feed.fill(plan(segment), start, frames);

    expect(
      fake.reads.map(({ fingerprint, start: from, frames: count }) => [fingerprint, from, count]),
    ).toEqual([['fp-a', sourceStart, sourceFrames]]);
    expectHeld(feed, fake, 'fp-a', sourceStart, sourceFrames);
  });

  it.each([
    ['before the range', seg(base), 10_000, 1000],
    ['after the range', seg(base), 0, 4800],
    ['a segment ending at the range start (frame 9 600 is not covered)', seg(base), 9600, 100],
  ])('opens and reads nothing for a segment %s', async (_label, segment, start, frames) => {
    const fake = createFakeAudio();
    const feed = createMixFeed(fake.source, { maxFrames: 10_000 });

    const result = await feed.fill(plan(segment), start, frames);

    expect(result).toEqual({ aborted: false, issues: [] });
    expect(fake.opens).toEqual([]);
    expect(fake.reads).toEqual([]);
  });

  it.each([[0.5], [2], [1.0000001]])(
    'never opens or reads for a segment at speed %s, and holds nothing for it',
    async (speed) => {
      const fake = createFakeAudio();
      const feed = createMixFeed(fake.source, { maxFrames: 10_000 });

      const result = await feed.fill(plan(seg({ ...base, speed })), 4800, 2000);

      expect(result).toEqual({ aborted: false, issues: [] });
      expect(fake.opens).toEqual([]);
      expect(fake.reads).toEqual([]);
      expect(pulled(feed, 'fp-a', 48000, 100).held).toBe(0);
    },
  );

  it('reads each audible segment in plan order, skipping a segment at another speed between them', async () => {
    const fake = createFakeAudio();
    const feed = createMixFeed(fake.source, { maxFrames: 10_000 });

    await feed.fill(
      plan(
        seg({ fingerprint: 'fp-b', from: 6000, to: 12000, src: 0 }),
        seg({ fingerprint: 'fp-c', from: 0, to: 12000, src: 0, speed: 2 }),
        seg(base),
      ),
      4000,
      3000,
    );

    expect(
      fake.reads.map(({ fingerprint, start, frames }) => [fingerprint, start, frames]),
    ).toEqual([
      ['fp-b', 0, 1000],
      ['fp-a', 48000, 2200],
    ]);
    expect(fake.opens.map((call) => call.fingerprint)).toEqual(['fp-b', 'fp-a']);
  });

  it('holds frames that are zeros past the end of the prepared audio as held, not missing', async () => {
    const fake = createFakeAudio({ 'fp-a': 48500 });
    const feed = createMixFeed(fake.source, { maxFrames: 10_000 });

    await feed.fill(plan(seg(base)), 4800, 1000);

    expectHeld(feed, fake, 'fp-a', 48000, 1000);
    const tail = pulled(feed, 'fp-a', 48500, 500);
    expect(tail.held).toBe(500);
    expect(differences(tail.samples, new Float32Array(1000))).toEqual([]);
  });

  it('passes the fill signal to every open and read', async () => {
    const fake = createFakeAudio();
    const feed = createMixFeed(fake.source, { maxFrames: 10_000 });
    const controller = new AbortController();

    await feed.fill(
      plan(seg(base), seg({ fingerprint: 'fp-b', from: 4800, to: 9600, src: 0 })),
      4800,
      1000,
      { signal: controller.signal },
    );

    expect(fake.opens.map((call) => call.signal)).toEqual([controller.signal, controller.signal]);
    expect(fake.reads.map((call) => call.signal)).toEqual([controller.signal, controller.signal]);
  });
});

describe('createMixFeed: readers (FD2, FD3)', () => {
  const early = seg({ fingerprint: 'fp-a', from: 0, to: 3000, src: 0 });
  const late = seg({ fingerprint: 'fp-b', from: 0, to: 12000, src: 0 });

  it('opens one reader per fingerprint however many segments use it, and reads them one after the other', async () => {
    const fake = createFakeAudio();
    const feed = createMixFeed(fake.source, { maxFrames: 10_000 });

    await feed.fill(
      plan(
        seg({ fingerprint: 'fp-a', from: 0, to: 6000, src: 0 }),
        seg({ fingerprint: 'fp-b', from: 0, to: 6000, src: 0 }),
        seg({ fingerprint: 'fp-a', from: 1200, to: 4800, src: 30000 }),
      ),
      1200,
      3000,
    );

    expect(fake.opens.map((call) => call.fingerprint)).toEqual(['fp-a', 'fp-b']);
    expect(
      fake.reads.map(({ fingerprint, start, frames }) => [fingerprint, start, frames]),
    ).toEqual([
      ['fp-a', 1200, 3000],
      ['fp-b', 1200, 3000],
      ['fp-a', 30000, 3000],
    ]);
    expect(liveReaders(fake, 'fp-a')).toBe(1);
  });

  it('keeps a reader open across fills while a segment of it still ends after the fill', async () => {
    const fake = createFakeAudio();
    const feed = createMixFeed(fake.source, { maxFrames: 10_000 });

    await feed.fill(plan(late), 0, 1000);
    await feed.fill(plan(late), 1000, 1000);
    await feed.fill(plan(late), 2000, 1000);

    expect(openCount(fake, 'fp-b')).toBe(1);
    expect(closeCalls(fake)).toEqual([0]);
  });

  it('keeps the reader of a segment ending after the last frame and closes it when it ends at or before it', async () => {
    // The segment [0, 3 000) ends at the time of frame 3 000.
    const fake = createFakeAudio();
    const feed = createMixFeed(fake.source, { maxFrames: 10_000 });
    const segment = seg({ fingerprint: 'fp-a', from: 0, to: 3000, src: 0 });

    await feed.fill(plan(segment), 2000, 1000); // last frame 2 999
    expect(closeCalls(fake)).toEqual([0]);

    await feed.fill(plan(segment), 2001, 1000); // last frame 3 000, the segment's own end
    expect(closeCalls(fake)).toEqual([1]);
  });

  it('closes a reader that no segment of the new plan uses, and opens it again for a seek back', async () => {
    const fake = createFakeAudio();
    const feed = createMixFeed(fake.source, { maxFrames: 10_000 });

    await feed.fill(plan(early, late), 0, 1000);
    expect(closeCalls(fake)).toEqual([0, 0]);

    await feed.fill(plan(late), 4000, 1000); // fp-a's segment is gone from the plan
    expect(closeCalls(fake)).toEqual([1, 0]);

    await feed.fill(plan(early, late), 0, 1000); // a seek back
    expect(openCount(fake, 'fp-a')).toBe(2);
    expect(closeCalls(fake)).toEqual([1, 0, 0]);
    expectHeld(feed, fake, 'fp-a', 0, 1000);
  });

  it('never opens a reader for a segment that has ended before the range, and keeps the other', async () => {
    const fake = createFakeAudio();
    const feed = createMixFeed(fake.source, { maxFrames: 10_000 });

    await feed.fill(plan(early, late), 3000, 1000);

    expect(openCount(fake, 'fp-a')).toBe(0);
    expect(closeCalls(fake)).toEqual([0]);
  });

  it('does not keep a reader open for a segment at another speed', async () => {
    const fake = createFakeAudio();
    const feed = createMixFeed(fake.source, { maxFrames: 10_000 });

    await feed.fill(plan(seg({ fingerprint: 'fp-a', from: 0, to: 12000, src: 0 })), 0, 1000);
    await feed.fill(
      plan(seg({ fingerprint: 'fp-a', from: 0, to: 12000, src: 0, speed: 2 })),
      0,
      1000,
    );

    expect(closeCalls(fake)).toEqual([1]);
  });
});

describe('createMixFeed: pull (the MixSource)', () => {
  const music = seg({ fingerprint: 'fp-a', from: 4800, to: 9600, src: 48000 });

  it('copies held frames bit for bit from the window start and from the middle of it, left then right', async () => {
    const fake = createFakeAudio();
    const feed = createMixFeed(fake.source, { maxFrames: 10_000 });
    await feed.fill(plan(music), 4800, 3000);

    expectHeld(feed, fake, 'fp-a', 48000, 3000);
    expectHeld(feed, fake, 'fp-a', 48001, 1);
    expectHeld(feed, fake, 'fp-a', 49234, 1500);
    expectHeld(feed, fake, 'fp-a', 50999, 1);
  });

  it('returns how many frames it holds from the start when the request runs past the window', async () => {
    const fake = createFakeAudio();
    const feed = createMixFeed(fake.source, { maxFrames: 10_000 });
    await feed.fill(plan(music), 4800, 3000);

    const past = pulled(feed, 'fp-a', 50000, 4096);
    expect(past.held).toBe(1000);
    expect(past.overrun).toBe(false);
    expect(differences(past.samples, expectedSamples(fake, 'fp-a', 50000, 1000))).toEqual([]);
  });

  it.each([
    ['one frame before the window', 'fp-a', 47999, 10],
    ['at the window end', 'fp-a', 51000, 10],
    ['far beyond it', 'fp-a', 500_000, 10],
    ['another fingerprint', 'fp-b', 48000, 10],
  ])('returns 0 and writes nothing for %s', async (_label, fingerprint, start, frames) => {
    const feed = createMixFeed(createFakeAudio().source, { maxFrames: 10_000 });
    await feed.fill(plan(music), 4800, 3000); // holds source [48 000, 51 000) of fp-a
    const into = new Float32Array(2 * frames).fill(POISON);

    expect(feed.pull(fingerprint, start, frames, into)).toBe(0);

    expect(Array.from(into).every((value) => value === POISON)).toBe(true);
  });

  it('holds nothing before the first fill', () => {
    const feed = createMixFeed(createFakeAudio().source, { maxFrames: 10_000 });

    expect(pulled(feed, 'fp-a', 0, 100).held).toBe(0);
  });

  it('answers from the window holding the most frames from the start when windows overlap', async () => {
    const fake = createFakeAudio();
    const feed = createMixFeed(fake.source, { maxFrames: 10_000 });
    // fp-a windows: source [1 200, 3 000) and [2 400, 6 000).
    await feed.fill(
      plan(
        seg({ fingerprint: 'fp-a', from: 0, to: 1800, src: 1200 }),
        seg({ fingerprint: 'fp-a', from: 0, to: 3600, src: 2400 }),
      ),
      0,
      4000,
    );

    expect(pulled(feed, 'fp-a', 2500, 3000).held).toBe(3000);
    expect(pulled(feed, 'fp-a', 1500, 1000).held).toBe(1000);
    expect(pulled(feed, 'fp-a', 1500, 1500).held).toBe(1500);
    expect(pulled(feed, 'fp-a', 1500, 2000).held).toBe(1500);
    expectHeld(feed, fake, 'fp-a', 2500, 3000);
    expectHeld(feed, fake, 'fp-a', 1200, 1800);
  });

  it('serves a plan that differs only in level without another fill', async () => {
    const fake = createFakeAudio();
    const feed = createMixFeed(fake.source, { maxFrames: 10_000 });
    await feed.fill(plan(music), 4800, 3000);
    const louder = plan(seg({ fingerprint: 'fp-a', from: 4800, to: 9600, src: 48000, level: 2 }));

    const bus = new Float32Array(2 * 1000);
    const missing = createAudioMixer().mix(louder, 5000, 1000, bus, feed);

    expect(missing).toBe(0);
    expect(fake.reads.length).toBe(1);
  });

  it('replaces what it held with each fill', async () => {
    const fake = createFakeAudio();
    const feed = createMixFeed(fake.source, { maxFrames: 10_000 });
    await feed.fill(plan(music), 4800, 3000);

    await feed.fill(plan(music), 7800, 1800);

    expect(pulled(feed, 'fp-a', 48000, 100).held).toBe(0);
    expectHeld(feed, fake, 'fp-a', 51000, 1800);
  });

  it('holds nothing after a fill of 0 frames, and reads nothing for it', async () => {
    const fake = createFakeAudio();
    const feed = createMixFeed(fake.source, { maxFrames: 10_000 });
    await feed.fill(plan(music), 4800, 3000);

    const result = await feed.fill(plan(music), 6000, 0);

    expect(result).toEqual({ aborted: false, issues: [] });
    expect(fake.reads.length).toBe(1);
    expect(pulled(feed, 'fp-a', 48000, 100).held).toBe(0);
  });
});

describe('createMixFeed: failures (FD4)', () => {
  const failing = seg({ fingerprint: 'fp-a', from: 0, to: 6000, src: 0 });
  const healthy = seg({ fingerprint: 'fp-b', from: 0, to: 6000, src: 0 });
  const codes = ['not-prepared', 'invalid', 'io-error'] as const;

  describe.each(codes)('%s', (code) => {
    it.each([['open'], ['read']] as const)(
      'on %s: holds silence, reports one issue, then skips the fingerprint until reopen',
      async (where) => {
        const fake = createFakeAudio();
        const feed = createMixFeed(fake.source, { maxFrames: 10_000 });
        if (where === 'open') fake.failOpen('fp-a', code);
        else fake.failRead('fp-a', code);

        const first = await feed.fill(plan(failing, healthy), 1000, 2000);

        expect(first).toEqual({
          aborted: false,
          issues: [{ code, fingerprint: 'fp-a', message: expect.stringMatching(/\S/) }],
        });
        expectSilenceHeld(feed, 'fp-a', 1000, 2000);
        expectHeld(feed, fake, 'fp-b', 1000, 2000);
        expect(liveReaders(fake, 'fp-a')).toBe(0);
        expect(openCount(fake, 'fp-a')).toBe(1);
        expect(readCount(fake, 'fp-a')).toBe(where === 'read' ? 1 : 0);

        // Later fills skip it: no issue, no open, no read, silence still held.
        fake.failOpen('fp-a', undefined);
        fake.failRead('fp-a', undefined);
        const second = await feed.fill(plan(failing, healthy), 3000, 2000);
        expect(second).toEqual({ aborted: false, issues: [] });
        expect(openCount(fake, 'fp-a')).toBe(1);
        expect(readCount(fake, 'fp-a')).toBe(where === 'read' ? 1 : 0);
        expectSilenceHeld(feed, 'fp-a', 3000, 2000);
        expectHeld(feed, fake, 'fp-b', 3000, 2000);

        // After reopen the next fill opens it again and the samples come back.
        feed.reopen('fp-a');
        const third = await feed.fill(plan(failing, healthy), 3000, 2000);
        expect(third).toEqual({ aborted: false, issues: [] });
        expect(openCount(fake, 'fp-a')).toBe(2);
        expectHeld(feed, fake, 'fp-a', 3000, 2000);
      },
    );
  });

  it.each(codes)('reports %s once after a reopen when the failure comes back', async (code) => {
    const fake = createFakeAudio();
    const feed = createMixFeed(fake.source, { maxFrames: 10_000 });
    fake.failOpen('fp-a', code);

    const first = await feed.fill(plan(failing), 0, 1000);
    const skipped = await feed.fill(plan(failing), 0, 1000);
    feed.reopen('fp-a');
    const again = await feed.fill(plan(failing), 0, 1000);
    const skippedAgain = await feed.fill(plan(failing), 0, 1000);

    expect(first.issues.map((issue) => issue.code)).toEqual([code]);
    expect(skipped.issues).toEqual([]);
    expect(again.issues.map((issue) => issue.code)).toEqual([code]);
    expect(skippedAgain.issues).toEqual([]);
    expect(openCount(fake, 'fp-a')).toBe(2);
  });

  it('keeps the code of the failure: not-prepared is not io-error, and aborted is no issue', async () => {
    const fake = createFakeAudio();
    const feed = createMixFeed(fake.source, { maxFrames: 10_000 });
    fake.failOpen('fp-a', 'not-prepared');
    fake.failOpen('fp-b', 'io-error');

    const result = await feed.fill(plan(failing, healthy), 0, 1000);

    expect(result.issues.map((issue) => [issue.fingerprint, issue.code])).toEqual([
      ['fp-a', 'not-prepared'],
      ['fp-b', 'io-error'],
    ]);
  });

  it('reads a failing fingerprint once in a fill and reports it once, though two segments use it', async () => {
    const fake = createFakeAudio();
    const feed = createMixFeed(fake.source, { maxFrames: 10_000 });
    fake.failRead('fp-a', 'io-error');

    const result = await feed.fill(
      plan(failing, seg({ fingerprint: 'fp-a', from: 0, to: 6000, src: 18000 })),
      1000,
      2000,
    );

    expect(result.issues.length).toBe(1);
    expect(readCount(fake, 'fp-a')).toBe(1);
    expectSilenceHeld(feed, 'fp-a', 1000, 2000);
    expectSilenceHeld(feed, 'fp-a', 19000, 2000);
  });

  it('makes the frames an earlier read of the failing fingerprint gave silence too', async () => {
    const fake = createFakeAudio();
    const feed = createMixFeed(fake.source, { maxFrames: 10_000 });
    fake.failRead('fp-a', 'io-error', 1);

    const result = await feed.fill(
      plan(failing, seg({ fingerprint: 'fp-a', from: 0, to: 6000, src: 18000 })),
      1000,
      2000,
    );

    expect(result.issues.map((issue) => issue.code)).toEqual(['io-error']);
    expect(readCount(fake, 'fp-a')).toBe(2);
    expectSilenceHeld(feed, 'fp-a', 1000, 2000);
    expectSilenceHeld(feed, 'fp-a', 19000, 2000);
  });

  it('closes the failing reader once and reads the healthy fingerprint to its end', async () => {
    const fake = createFakeAudio();
    const feed = createMixFeed(fake.source, { maxFrames: 10_000 });
    fake.failRead('fp-a', 'invalid');

    await feed.fill(plan(failing, healthy), 1000, 2000);
    feed.close();

    expect(fake.readers.map((r) => [r.fingerprint, r.closeCalls])).toEqual([
      ['fp-a', 1],
      ['fp-b', 1],
    ]);
  });

  it('does not mark a fingerprint failed that the reader reported aborted without a signal abort', async () => {
    const fake = createFakeAudio();
    const feed = createMixFeed(fake.source, { maxFrames: 10_000 });
    fake.failOpen('fp-a', 'aborted');

    const first = await feed.fill(plan(failing), 0, 1000);
    fake.failOpen('fp-a', undefined);
    fake.failRead('fp-a', 'aborted');
    const second = await feed.fill(plan(failing), 0, 1000);
    fake.failRead('fp-a', undefined);
    const third = await feed.fill(plan(failing), 0, 1000);

    expect(first).toEqual({ aborted: true, issues: [] });
    expect(second).toEqual({ aborted: true, issues: [] });
    expect(third).toEqual({ aborted: false, issues: [] });
    expectHeld(feed, fake, 'fp-a', 0, 1000);
  });

  it('rejects a fill when a reader throws, leaves the feed usable, and holds nothing from the failed fill', async () => {
    const fake = createFakeAudio();
    const feed = createMixFeed(fake.source, { maxFrames: 10_000 });
    const broken = new Error('reader misuse');
    fake.behaviour.throwOnRead = broken;

    await expect(feed.fill(plan(healthy), 0, 1000)).rejects.toBe(broken);
    expect(pulled(feed, 'fp-b', 0, 100).held).toBe(0);

    fake.behaviour.throwOnRead = undefined;
    const result = await feed.fill(plan(healthy), 0, 1000);
    expect(result).toEqual({ aborted: false, issues: [] });
    expectHeld(feed, fake, 'fp-b', 0, 1000);
  });
});

describe('createMixFeed: abort (FD5)', () => {
  // With a fill of [0, 2 000) both read: fp-a source [600, 2 600), fp-b source [0, 1 400).
  const first = seg({ fingerprint: 'fp-a', from: 0, to: 2400, src: 600 });
  const second = seg({ fingerprint: 'fp-b', from: 600, to: 3000, src: 0 });
  const both = plan(first, second);

  it('resolves aborted with no open when the signal is already aborted, and holds nothing', async () => {
    const fake = createFakeAudio();
    const feed = createMixFeed(fake.source, { maxFrames: 2000 });
    await feed.fill(both, 0, 2000);
    const controller = new AbortController();
    controller.abort();

    const result = await feed.fill(both, 0, 2000, { signal: controller.signal });

    expect(result).toEqual({ aborted: true, issues: [] });
    expect(fake.opens.length).toBe(2);
    expect(fake.reads.length).toBe(2);
    expect(pulled(feed, 'fp-a', 600, 100).held).toBe(0);
    expect(pulled(feed, 'fp-b', 0, 100).held).toBe(0);
  });

  describe.each([[false], [true]])('a reader that ignores the signal: %s', (ignoreSignal) => {
    it.each([
      ['the open of the first fingerprint', 0],
      ['the read of the first fingerprint', 1],
      ['the open of the second fingerprint', 2],
      ['the read of the second fingerprint', 3],
    ])(
      'resolves aborted when the signal aborts during %s, closing nothing',
      async (_label, step) => {
        const fake = createFakeAudio();
        fake.behaviour.manual = true;
        fake.behaviour.ignoreSignal = ignoreSignal;
        const feed = createMixFeed(fake.source, { maxFrames: 2000 });
        const controller = new AbortController();

        const filling = feed.fill(both, 0, 2000, { signal: controller.signal });
        for (let done = 0; done < step; done += 1) {
          await settle();
          expect(fake.pending()).toBe(1);
          fake.release();
        }
        await settle();
        expect(fake.pending()).toBe(1);
        controller.abort();
        await settle();
        if (ignoreSignal) {
          expect(fake.pending()).toBe(1);
          fake.release();
        }
        const result = await filling;

        expect(result).toEqual({ aborted: true, issues: [] });
        expect(closeCalls(fake).every((calls) => calls === 0)).toBe(true);
        expect(pulled(feed, 'fp-a', 600, 100).held).toBe(0);
        expect(pulled(feed, 'fp-b', 0, 100).held).toBe(0);

        // No fingerprint was marked failed: the next fill reads everything, with no issue.
        fake.behaviour.manual = false;
        fake.behaviour.ignoreSignal = false;
        const again = await feed.fill(both, 0, 2000);
        expect(again).toEqual({ aborted: false, issues: [] });
        expect(liveReaders(fake, 'fp-a')).toBe(1);
        expect(liveReaders(fake, 'fp-b')).toBe(1);
        expectHeld(feed, fake, 'fp-a', 600, 2000);
        expectHeld(feed, fake, 'fp-b', 0, 1400);
      },
    );
  });

  it('keeps readers that were open before the abort open, and uses them again without opening', async () => {
    const fake = createFakeAudio();
    const feed = createMixFeed(fake.source, { maxFrames: 2000 });
    await feed.fill(both, 0, 2000);
    fake.behaviour.manual = true;
    const controller = new AbortController();

    const filling = feed.fill(both, 0, 2000, { signal: controller.signal });
    await settle();
    controller.abort();
    await settle();
    const result = await filling;

    expect(result.aborted).toBe(true);
    expect(closeCalls(fake)).toEqual([0, 0]);
    fake.behaviour.manual = false;
    await feed.fill(both, 0, 2000);
    expect(fake.opens.length).toBe(2);
    expectHeld(feed, fake, 'fp-a', 600, 2000);
  });

  it('returns the issues found before the abort, and the failed fingerprint stays failed', async () => {
    const fake = createFakeAudio();
    fake.behaviour.manual = true;
    fake.failOpen('fp-a', 'io-error');
    const feed = createMixFeed(fake.source, { maxFrames: 2000 });
    const controller = new AbortController();

    const filling = feed.fill(both, 0, 2000, { signal: controller.signal });
    await settle();
    fake.release(); // fp-a's open fails
    await settle();
    expect(fake.pending()).toBe(1); // fp-b's open
    controller.abort();
    const result = await filling;

    expect(result).toEqual({
      aborted: true,
      issues: [{ code: 'io-error', fingerprint: 'fp-a', message: expect.stringMatching(/\S/) }],
    });
    fake.behaviour.manual = false;
    const again = await feed.fill(both, 0, 2000);
    expect(again).toEqual({ aborted: false, issues: [] });
    expect(openCount(fake, 'fp-a')).toBe(1);
  });
});

describe('createMixFeed: close (FD3)', () => {
  const first = seg({ fingerprint: 'fp-a', from: 0, to: 6000, src: 0 });
  const second = seg({ fingerprint: 'fp-b', from: 0, to: 6000, src: 0 });

  it('closes every open reader exactly once, and a second close closes nothing more', async () => {
    const fake = createFakeAudio();
    const feed = createMixFeed(fake.source, { maxFrames: 10_000 });
    await feed.fill(plan(first, second), 0, 1000);
    expect(closeCalls(fake)).toEqual([0, 0]);

    feed.close();
    expect(closeCalls(fake)).toEqual([1, 1]);

    feed.close();
    feed.close();
    expect(closeCalls(fake)).toEqual([1, 1]);
  });

  it('does not close a reader that a fill already closed, and drops what it held', async () => {
    const fake = createFakeAudio();
    const feed = createMixFeed(fake.source, { maxFrames: 10_000 });
    const brief = plan(first, seg({ fingerprint: 'fp-b', from: 0, to: 1200, src: 0 }));
    await feed.fill(brief, 0, 1000);
    await feed.fill(brief, 1500, 500); // fp-b's segment has ended: its reader closes
    expect(closeCalls(fake)).toEqual([0, 1]);

    feed.close();

    expect(closeCalls(fake)).toEqual([1, 1]);
    expect(pulled(feed, 'fp-a', 1500, 100).held).toBe(0);
  });

  it('is harmless with nothing opened', () => {
    const feed = createMixFeed(createFakeAudio().source, { maxFrames: 10_000 });

    expect(() => {
      feed.close();
      feed.close();
    }).not.toThrow();
  });

  it('rejects a fill after it, and opens nothing', async () => {
    const fake = createFakeAudio();
    const feed = createMixFeed(fake.source, { maxFrames: 10_000 });
    feed.close();

    await expect(feed.fill(plan(first), 0, 1000)).rejects.toBeInstanceOf(Error);

    expect(fake.opens).toEqual([]);
  });

  it('closes a reader that opens after it, once, and the fill resolves aborted holding nothing', async () => {
    const fake = createFakeAudio();
    fake.behaviour.manual = true;
    const feed = createMixFeed(fake.source, { maxFrames: 10_000 });

    const filling = feed.fill(plan(first), 0, 1000);
    await settle();
    feed.close();
    fake.release();
    const result = await filling;
    await settle();

    expect(result).toEqual({ aborted: true, issues: [] });
    expect(closeCalls(fake)).toEqual([1]);
    expect(fake.reads).toEqual([]);
    expect(pulled(feed, 'fp-a', 0, 100).held).toBe(0);
  });

  it.each([[false], [true]])(
    'resolves aborted, holding nothing, when a read lands after it (the reader throws then: %s)',
    async (throwAfterClose) => {
      const fake = createFakeAudio();
      fake.behaviour.manual = true;
      fake.behaviour.throwAfterClose = throwAfterClose;
      const feed = createMixFeed(fake.source, { maxFrames: 10_000 });

      const filling = feed.fill(plan(first, second), 0, 1000);
      await settle();
      fake.release(); // the open of fp-a
      await settle();
      expect(fake.pending()).toBe(1); // its read
      feed.close();
      fake.release();
      const result = await filling;
      await settle();

      expect(result).toEqual({ aborted: true, issues: [] });
      expect(closeCalls(fake)).toEqual([1]);
      expect(openCount(fake, 'fp-b')).toBe(0);
      expect(pulled(feed, 'fp-a', 0, 100).held).toBe(0);
    },
  );

  it('reports no issue for a read that fails after it', async () => {
    const fake = createFakeAudio();
    fake.behaviour.manual = true;
    fake.failRead('fp-a', 'io-error');
    const feed = createMixFeed(fake.source, { maxFrames: 10_000 });

    const filling = feed.fill(plan(first, second), 0, 1000);
    await settle();
    fake.release(); // the open of fp-a
    await settle();
    expect(fake.pending()).toBe(1); // its read
    feed.close();
    fake.release();
    const result = await filling;

    expect(result).toEqual({ aborted: true, issues: [] });
    expect(closeCalls(fake)).toEqual([1]);
    expect(openCount(fake, 'fp-b')).toBe(0);
  });
});

describe('createMixFeed: misuse and memory (FD6, FD7)', () => {
  const music = seg({ fingerprint: 'fp-a', from: 0, to: 12000, src: 0 });

  it.each([
    ['frames above maxFrames', 0, 1001],
    ['a negative start', -1, 10],
    ['a fractional start', 1.5, 10],
    ['a NaN start', Number.NaN, 10],
    ['an unsafe start', 2 ** 53, 0],
    ['a negative frame count', 0, -1],
    ['a fractional frame count', 0, 2.5],
    ['a NaN frame count', 0, Number.NaN],
    ['an infinite frame count', 0, Number.POSITIVE_INFINITY],
    ['a range ending after the last mixable frame', MAX_MIX_FRAME_END, 1],
  ])(
    'rejects a fill with %s as a RangeError, reading nothing and keeping what it held',
    async (_label, start, frames) => {
      const fake = createFakeAudio();
      const feed = createMixFeed(fake.source, { maxFrames: 1000 });
      await feed.fill(plan(music), 0, 500);
      const reads = fake.reads.length;

      await expect(feed.fill(plan(music), start, frames)).rejects.toBeInstanceOf(RangeError);

      expect(fake.reads.length).toBe(reads);
      expectHeld(feed, fake, 'fp-a', 0, 500);
    },
  );

  it('accepts exactly maxFrames, and a last range ending at the last mixable frame', async () => {
    const fake = createFakeAudio();
    const feed = createMixFeed(fake.source, { maxFrames: 1000 });

    await expect(feed.fill(plan(music), 0, 1000)).resolves.toEqual({ aborted: false, issues: [] });
    await expect(feed.fill(plan(), MAX_MIX_FRAME_END - 1, 1)).resolves.toEqual({
      aborted: false,
      issues: [],
    });
    expect(fake.reads[0]?.frames).toBe(1000);
  });

  it('defaults maxFrames to 480 000: 10 s fit, one frame more is rejected', async () => {
    const feed = createMixFeed(createFakeAudio().source);

    await expect(feed.fill(plan(), 0, 480_000)).resolves.toEqual({ aborted: false, issues: [] });
    await expect(feed.fill(plan(), 0, 480_001)).rejects.toBeInstanceOf(RangeError);
  });

  it.each([[0], [-1], [1.5], [Number.NaN], [Number.POSITIVE_INFINITY], [2 ** 53]])(
    'throws a RangeError creating a feed with maxFrames %s',
    (maxFrames) => {
      expect(() => createMixFeed(createFakeAudio().source, { maxFrames })).toThrow(RangeError);
    },
  );

  it('rejects a fill while another runs, leaves the running one to finish, and works after', async () => {
    const fake = createFakeAudio();
    fake.behaviour.manual = true;
    const feed = createMixFeed(fake.source, { maxFrames: 1000 });

    const running = feed.fill(plan(music), 0, 500);
    await settle();
    const overlapping = await Promise.race([
      feed.fill(plan(music), 0, 500).then(
        () => 'resolved',
        (error: unknown) => error,
      ),
      settle().then(() => 'pending'),
    ]);

    expect(overlapping).toBeInstanceOf(Error);
    expect(overlapping).not.toBeInstanceOf(RangeError);
    expect(fake.opens.length).toBe(1);
    fake.release();
    await settle();
    fake.release();
    await expect(running).resolves.toEqual({ aborted: false, issues: [] });
    fake.behaviour.manual = false;
    await expect(feed.fill(plan(music), 0, 500)).resolves.toEqual({ aborted: false, issues: [] });
  });

  it('reads into one buffer of 2 × maxFrames floats per audible segment, and reuses them on later fills', async () => {
    const fake = createFakeAudio();
    const feed = createMixFeed(fake.source, { maxFrames: 1000 });
    const two = plan(music, seg({ fingerprint: 'fp-b', from: 0, to: 12000, src: 0 }));

    await feed.fill(two, 0, 1000);
    await feed.fill(two, 1000, 1000);
    await feed.fill(plan(music), 2000, 500);

    const buffers = fake.reads.map((call) => call.samples.buffer);
    expect(fake.reads.map((call) => call.samples.buffer.byteLength)).toEqual([
      8000, 8000, 8000, 8000, 8000,
    ]);
    expect(buffers[0]).not.toBe(buffers[1]);
    expect(buffers[2]).toBe(buffers[0]);
    expect(buffers[3]).toBe(buffers[1]);
    expect(buffers[4]).toBe(buffers[0]);
    expect(fake.reads.map((call) => call.frames)).toEqual([1000, 1000, 1000, 1000, 500]);
  });

  it('reads five clips one after another in one fill into one buffer, each at its own offset', async () => {
    const fake = createFakeAudio();
    const feed = createMixFeed(fake.source, { maxFrames: 1020 });
    const clips = [0, 1, 2, 3, 4].map((k) =>
      seg({ fingerprint: `fp-${k}`, from: 204 * k, to: 204 * (k + 1), src: 600 * k }),
    );

    await feed.fill(plan(...clips), 0, 1020);

    expect(distinctBuffers(fake.reads)).toBe(1);
    expect(fake.reads.map((call) => call.samples.buffer.byteLength)).toEqual(Array(5).fill(8160));
    expect(fake.reads.map((call) => call.samples.byteOffset)).toEqual(
      [0, 1, 2, 3, 4].map((k) => 204 * k * 2 * 4),
    );
    expect(fake.reads.map((call) => [call.fingerprint, call.start, call.frames])).toEqual(
      [0, 1, 2, 3, 4].map((k) => [`fp-${k}`, 600 * k, 204]),
    );
    for (const k of [0, 1, 2, 3, 4]) expectHeld(feed, fake, `fp-${k}`, 600 * k, 204);
  });

  it.each([
    ['output order', [0, 1, 2]],
    ['reverse order', [2, 1, 0]],
    ['mixed order', [1, 2, 0]],
  ])(
    'reads three segments of which at most two overlap into two buffers, plan in %s',
    async (_label, order) => {
      const fake = createFakeAudio();
      const feed = createMixFeed(fake.source, { maxFrames: 1200 });
      // The first and the third only touch at frame 600; the second overlaps both.
      const specs = [
        { fingerprint: 'fp-0', from: 0, to: 600, src: 0 },
        { fingerprint: 'fp-1', from: 300, to: 900, src: 0 },
        { fingerprint: 'fp-2', from: 600, to: 1200, src: 0 },
      ];

      await feed.fill(plan(...order.map((k) => seg(specs[k]!))), 0, 1200);

      expect(fake.reads.map((call) => call.fingerprint)).toEqual(order.map((k) => `fp-${k}`));
      expect(distinctBuffers(fake.reads)).toBe(2);
      const bufferOf = (fingerprint: string): ArrayBuffer =>
        fake.reads.find((call) => call.fingerprint === fingerprint)!.samples.buffer as ArrayBuffer;
      expect(bufferOf('fp-0')).toBe(bufferOf('fp-2'));
      expect(bufferOf('fp-1')).not.toBe(bufferOf('fp-0'));
      expect(
        fake.reads.map((call) => [call.fingerprint, call.samples.byteOffset / 8]).sort(),
      ).toEqual([
        ['fp-0', 0],
        ['fp-1', 300],
        ['fp-2', 600],
      ]);
      expectHeld(feed, fake, 'fp-0', 0, 600);
      expectHeld(feed, fake, 'fp-1', 0, 600);
      expectHeld(feed, fake, 'fp-2', 0, 600);
    },
  );

  it('keeps two reads that overlap by one frame in two buffers, the first read intact', async () => {
    const fake = createFakeAudio();
    const feed = createMixFeed(fake.source, { maxFrames: 1200 });
    // 12 470 µs is frame 599: the second segment's first frame is the first segment's last.
    const second = { ...seg({ fingerprint: 'fp-1', from: 600, to: 1200, src: 0 }), start: 12_470 };

    await feed.fill(plan(seg({ fingerprint: 'fp-0', from: 0, to: 600, src: 0 }), second), 0, 1200);

    expect(distinctBuffers(fake.reads)).toBe(2);
    expect(fake.reads.map((call) => call.samples.byteOffset / 8)).toEqual([0, 599]);
    expectHeld(feed, fake, 'fp-0', 0, 600);
  });

  it('never uses more buffers over many fills than the most segments audible at once in one', async () => {
    const fake = createFakeAudio();
    const feed = createMixFeed(fake.source, { maxFrames: 480 });
    // Four clips one after another, then two more that overlap the last: three at once from 900 to 960.
    const specs = [
      { fingerprint: 'fp-0', from: 0, to: 240, src: 0 },
      { fingerprint: 'fp-1', from: 240, to: 480, src: 0 },
      { fingerprint: 'fp-2', from: 480, to: 720, src: 0 },
      { fingerprint: 'fp-3', from: 720, to: 960, src: 0 },
      { fingerprint: 'fp-4', from: 600, to: 1002, src: 0 },
      { fingerprint: 'fp-5', from: 900, to: 1200, src: 0 },
    ];
    const audible = plan(...specs.map(seg));
    const depthIn = (start: number, end: number): number => {
      const points = [start, ...specs.map((spec) => spec.from).filter((p) => p > start && p < end)];
      return Math.max(
        ...points.map((p) => specs.filter((spec) => spec.from <= p && p < spec.to).length),
      );
    };

    let state = 0x2545f491;
    const nextInt = (below: number): number => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state % below;
    };
    const fills: [number, number][] = [
      [0, 480],
      [480, 480],
      [900, 60],
      ...Array.from({ length: 80 }, (): [number, number] => [
        6 * nextInt(190),
        6 * (1 + nextInt(80)),
      ]),
    ];

    const overBound: string[] = [];
    const wrong: string[] = [];
    let largest = 0;
    for (const [start, frames] of fills) {
      const before = fake.reads.length;
      await feed.fill(audible, start, frames);
      const used = distinctBuffers(fake.reads.slice(before));
      const bound = depthIn(start, start + frames);
      largest = Math.max(largest, bound);
      if (used > bound) overBound.push(`fill [${start}, ${start + frames}): ${used} > ${bound}`);
      for (const spec of specs) {
        const first = Math.max(start, spec.from);
        const last = Math.min(start + frames, spec.to);
        if (first >= last) continue;
        const got = pulled(feed, spec.fingerprint, first - spec.from, last - first);
        const expected = expectedSamples(fake, spec.fingerprint, first - spec.from, last - first);
        if (got.held !== last - first || differences(got.samples, expected).length > 0) {
          wrong.push(`fill [${start}, ${start + frames}): ${spec.fingerprint}`);
        }
      }
    }

    expect(overBound).toEqual([]);
    expect(wrong).toEqual([]);
    expect(largest).toBe(3);
    expect(distinctBuffers(fake.reads)).toBe(3);
  });

  it('bounds one read to the fill, not to the segment, whatever the segment length', async () => {
    const fake = createFakeAudio();
    const feed = createMixFeed(fake.source, { maxFrames: 1000 });

    await feed.fill(
      plan(seg({ fingerprint: 'fp-a', from: 0, to: 600_000, src: 0 })),
      100_000,
      1000,
    );

    expect(fake.reads.map((call) => [call.start, call.frames])).toEqual([[100_000, 1000]]);
    expect(pulled(feed, 'fp-a', 101_000, 10).held).toBe(0);
  });
});

describe('createMixFeed: a range in parts holds the same windows (FD8)', () => {
  it('gives the same samples for a range read whole and in parts of different sizes', async () => {
    const fake = createFakeAudio();
    const feed = createMixFeed(fake.source, { maxFrames: 10_000 });
    const music = plan(
      seg({ fingerprint: 'fp-a', from: 600, to: 9000, src: 12000 }),
      seg({ fingerprint: 'fp-b', from: 3000, to: 10_800, src: 0 }),
    );

    await feed.fill(music, 0, 9000);
    const whole = [pulled(feed, 'fp-a', 12000, 8400), pulled(feed, 'fp-b', 0, 6000)];

    const parts = [
      [0, 1],
      [1, 2999],
      [3000, 2500],
      [5500, 3500],
    ] as const;
    const joined = { a: new Float32Array(2 * 8400), b: new Float32Array(2 * 6000) };
    for (const [start, frames] of parts) {
      await feed.fill(music, start, frames);
      const firstA = Math.max(start, 600);
      const lastA = Math.min(start + frames, 9000);
      if (firstA < lastA) {
        const piece = pulled(feed, 'fp-a', firstA + 11400, lastA - firstA);
        expect(piece.held).toBe(lastA - firstA);
        joined.a.set(piece.samples, 2 * (firstA - 600));
      }
      const firstB = Math.max(start, 3000);
      const lastB = Math.min(start + frames, 9000);
      if (firstB < lastB) {
        const piece = pulled(feed, 'fp-b', firstB - 3000, lastB - firstB);
        expect(piece.held).toBe(lastB - firstB);
        joined.b.set(piece.samples, 2 * (firstB - 3000));
      }
    }

    expect(whole[0]?.held).toBe(8400);
    expect(whole[1]?.held).toBe(6000);
    expect(differences(whole[0]!.samples, joined.a)).toEqual([]);
    expect(differences(whole[1]!.samples, joined.b)).toEqual([]);
    expect(differences(joined.a, expectedSamples(fake, 'fp-a', 12000, 8400))).toEqual([]);
    expect(differences(joined.b, expectedSamples(fake, 'fp-b', 0, 6000))).toEqual([]);
  });
});

describe('createMixFeed with createAudioMixer: a range mixed in one call or in many', () => {
  const crossfade = (direction: GainRamp['direction'], start: number): GainRamp => ({
    direction,
    shape: 'equal-power',
    start,
    length: 100_000,
  });
  const music = plan(
    seg({
      fingerprint: 'fp-a',
      from: 0,
      to: 19200,
      src: 2400,
      level: 0.9,
      ramps: [
        { direction: 'in', shape: 'linear', start: 0, length: 50_000 },
        crossfade('out', 300_000),
      ],
    }),
    seg({
      fingerprint: 'fp-b',
      from: 14400,
      to: 28800,
      src: 48000,
      ramps: [crossfade('in', 300_000)],
    }),
    seg({ fingerprint: 'fp-a', from: 24000, to: 28800, src: 96000, level: 1.5 }),
    seg({ fingerprint: 'fp-c', from: 0, to: 28800, src: 0, speed: 2 }),
  );
  const prepared = { 'fp-a': 100_000, 'fp-b': 60_000, 'fp-c': 100_000 };
  const total = 28800;

  /** The reference: the same mixer over a source that computes every sample, held without limit. */
  function reference(fake: FakeAudio): Float32Array {
    const direct: MixSource = {
      pull(fingerprint, start, frames, into) {
        for (let n = 0; n < frames; n += 1) {
          into[2 * n] = fake.sampleAt(fingerprint, start + n, 0);
          into[2 * n + 1] = fake.sampleAt(fingerprint, start + n, 1);
        }
        return frames;
      },
    };
    const bus = new Float32Array(2 * total);
    createAudioMixer().mix(music, 0, total, bus, direct);
    return bus;
  }

  async function mixChunked(
    feed: MixFeed,
    sizes: readonly number[],
    fillFrames: number,
  ): Promise<{ bus: Float32Array; missing: number }> {
    const mixer = createAudioMixer();
    const bus = new Float32Array(2 * total).fill(5);
    let missing = 0;
    let filled = 0;
    let position = 0;
    let turn = 0;
    while (position < total) {
      if (position >= filled) {
        const frames = Math.min(fillFrames, total - position);
        const result = await feed.fill(music, position, frames);
        expect(result).toEqual({ aborted: false, issues: [] });
        filled = position + frames;
      }
      const frames = Math.min(sizes[turn % sizes.length]!, filled - position, total - position);
      missing += mixer.mix(music, position, frames, bus.subarray(2 * position), feed);
      position += frames;
      turn += 1;
    }
    return { bus, missing };
  }

  it('mixes the range in one call equal to the reference, with every source frame held', async () => {
    const fake = createFakeAudio(prepared);
    const feed = createMixFeed(fake.source, { maxFrames: 30_000 });
    await feed.fill(music, 0, total);

    const bus = new Float32Array(2 * total).fill(5);
    const missing = createAudioMixer().mix(music, 0, total, bus, feed);

    expect(missing).toBe(0);
    expect(differences(bus, reference(fake))).toEqual([]);
    expect(fake.opens.map((call) => call.fingerprint)).toEqual(['fp-a', 'fp-b']);
    expect(
      fake.reads.map(({ fingerprint, start, frames }) => [fingerprint, start, frames]),
    ).toEqual([
      ['fp-a', 2400, 19200],
      ['fp-b', 48000, 14400],
      ['fp-a', 96000, 4800],
    ]);
  });

  it.each<[string, number[], number]>([
    ['128-frame calls, a fill per call', [128], 128],
    ['irregular calls, a fill per call', [1, 4095, 4096, 4097, 777, 3], 4097],
    ['128-frame calls inside fills of 8 192', [128], 8192],
    ['4 096-frame calls inside fills of 10 000', [4096], 10_000],
  ])('gives the same samples mixing in %s', async (_label, sizes, fillFrames) => {
    const fake = createFakeAudio(prepared);
    const feed = createMixFeed(fake.source, { maxFrames: 30_000 });

    const chunked = await mixChunked(feed, sizes, fillFrames);

    expect(chunked.missing).toBe(0);
    expect(differences(chunked.bus, reference(fake))).toEqual([]);
    expect(fake.opens.map((call) => call.fingerprint)).not.toContain('fp-c');
  });

  it('counts a frame outside the held windows as missing and mixes it as silence', async () => {
    const fake = createFakeAudio(prepared);
    const feed = createMixFeed(fake.source, { maxFrames: 30_000 });
    await feed.fill(music, 0, 1000);

    const bus = new Float32Array(2 * 2000).fill(5);
    const missing = createAudioMixer().mix(music, 0, 2000, bus, feed);

    expect(missing).toBe(1000);
    expect(differences(bus.slice(0, 2000), reference(fake).slice(0, 2000))).toEqual([]);
    expect(Array.from(bus.subarray(2000)).every((value) => value === 0)).toBe(true);
  });
});

describe('createMixFeed: the result type', () => {
  it('resolves a MixFillResult with the aborted flag and the issues', async () => {
    const feed = createMixFeed(createFakeAudio().source);

    const result: MixFillResult = await feed.fill(plan(), 0, 10);

    expect(result).toEqual({ aborted: false, issues: [] });
  });

  it('is a MixSource: its pull answers the mixer', () => {
    const feed: MixSource = createMixFeed(createFakeAudio().source);

    expect(feed.pull('fp-a', 0, 1, new Float32Array(2))).toBe(0);
  });
});
