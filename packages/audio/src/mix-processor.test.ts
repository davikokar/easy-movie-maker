import { asAssetId, asClipId } from '@moviemaker/core';
import type { AudioSegment } from '@moviemaker/core';
import { describe, expect, it } from 'vitest';

import { MIX_PROCESSOR_NAME, MIX_SAMPLE_RATE, defineMixProcessor } from './index';
import type { MixPlan, MixProcessor } from './index';
import { defineMixProcessorWith } from './mix-processor';
import { MIX_POSITION_QUANTA } from './mix-protocol';
import type { MixProcessorStats, MixTransport } from './mix-protocol';
import { createMixRingBuffer, createMixRingWriter } from './mix-ring';
import type { MixRingBlock, MixRingOptions, MixRingWriter } from './mix-ring';
import type { MixerAllocator } from './mixer';

// ---------------------------------------------------------------------------------------------
// Fakes: the worklet's base class and ports, driven by hand. The feeder is played by the test,
// through the ring's real writer.
// ---------------------------------------------------------------------------------------------

interface Sent {
  readonly message: Record<string, unknown>;
  readonly transfer: readonly unknown[];
}

class FakePort {
  onmessage: ((event: { data: unknown }) => void) | null = null;
  closed = false;
  readonly sent: Sent[] = [];

  postMessage(message: unknown, options?: { readonly transfer?: readonly unknown[] }): void {
    this.sent.push({
      message: message as Record<string, unknown>,
      transfer: options?.transfer ?? [],
    });
  }

  close(): void {
    this.closed = true;
  }

  ofType(type: string): Record<string, unknown>[] {
    return this.sent.filter(({ message }) => message.type === type).map(({ message }) => message);
  }
}

class FakeBase {
  readonly fake = new FakePort();
  readonly port = this.fake as unknown as MessagePort;
  readonly received: unknown;

  constructor(received?: unknown) {
    this.received = received;
  }
}

function asPort(port: FakePort): MessagePort {
  return port as unknown as MessagePort;
}

// ---------------------------------------------------------------------------------------------
// Independent arithmetic: tracks whose frames are exact (every time a multiple of 125 µs, so a
// time is 6 / 125 of its µs in frames), samples hashed from fingerprint, frame, and channel
// ---------------------------------------------------------------------------------------------

function value(fingerprint: string, frame: number, channel: number): number {
  let hash = 2_166_136_261;
  for (let i = 0; i < fingerprint.length; i++) {
    hash = Math.imul(hash ^ fingerprint.charCodeAt(i), 16_777_619);
  }
  hash = Math.imul(hash ^ frame, 2_246_822_519);
  hash ^= hash >>> 13;
  hash = Math.imul(hash ^ (channel + 1), 3_266_489_917);
  hash ^= hash >>> 16;
  return Math.fround((hash >>> 0) / 4_294_967_296 - 0.5);
}

function run(fingerprint: string, first: number, count: number): Float32Array {
  const samples = new Float32Array(count * 2);
  for (let n = 0; n < count; n++) {
    samples[n * 2] = value(fingerprint, first + n, 0);
    samples[n * 2 + 1] = value(fingerprint, first + n, 1);
  }
  return samples;
}

interface Track {
  readonly fingerprint: string;
  /** The output frames [first, end) it covers, and the shift from an output frame to its source frame. */
  readonly first: number;
  readonly end: number;
  readonly shift: number;
  readonly level: number;
  readonly segment: AudioSegment;
}

function framesOf(micros: number): number {
  if (micros % 125 !== 0) throw new Error(`${micros} µs is not a whole number of frames`);
  return (micros / 125) * 6;
}

function track(
  fingerprint: string,
  start: number,
  end: number,
  sourceIn: number,
  level: number,
): Track {
  return {
    fingerprint,
    first: framesOf(start),
    end: framesOf(end),
    shift: framesOf(sourceIn) - framesOf(start),
    level,
    segment: {
      kind: 'music',
      clipId: asClipId('clip'),
      assetId: asAssetId('asset'),
      fingerprint,
      start,
      end,
      mapping: { in: sourceIn, out: sourceIn + (end - start), speed: 1 },
      pitch: 'preserve',
      gain: { level, ramps: [] },
    },
  };
}

// fp-b starts at frame 48 and reads source frames from 12 000: a shift of 11 952.
const TRACKS: readonly Track[] = [
  track('fp-a', 0, 10_000_000, 0, 0.5),
  track('fp-b', 1_000, 5_000_000, 250_000, 0.4),
];

function planOf(tracks: readonly Track[]): MixPlan {
  return { audio: tracks.map((t) => t.segment) };
}

// The bus of output frames [position, position + frames): gain × sample added in plan order,
// clipped to ±1, rounded to 32 bits; a source frame `holds` refuses plays as silence.
function expectedBus(
  tracks: readonly Track[],
  position: number,
  frames: number,
  holds: (fingerprint: string, sourceFrame: number) => boolean = () => true,
): Float32Array {
  const bus = new Float32Array(frames * 2);
  for (let n = 0; n < frames; n++) {
    const frame = position + n;
    for (let channel = 0; channel < 2; channel++) {
      let sum = 0;
      for (const t of tracks) {
        if (frame < t.first || frame >= t.end) continue;
        if (!holds(t.fingerprint, frame + t.shift)) continue;
        sum += t.level * value(t.fingerprint, frame + t.shift, channel);
      }
      bus[n * 2 + channel] = Math.fround(sum > 1 ? 1 : sum < -1 ? -1 : sum);
    }
  }
  return bus;
}

function differences(
  left: Float32Array,
  right: Float32Array,
  expected: Float32Array,
  position: number,
): number[] {
  const wrong: number[] = [];
  for (let n = 0; n < left.length; n++) {
    if (!Object.is(left[n], expected[n * 2]) || !Object.is(right[n], expected[n * 2 + 1])) {
      wrong.push(position + n);
    }
  }
  return wrong;
}

// ---------------------------------------------------------------------------------------------
// The rig
// ---------------------------------------------------------------------------------------------

const RING: MixRingOptions = { readAhead: 4096, lanes: 4 };

interface Scope {
  sampleRate: number;
  currentFrame: number;
}

interface Rig {
  readonly processor: MixProcessor;
  readonly hostPort: FakePort;
  readonly feederPort: FakePort;
  readonly scope: Scope;
  readonly transport: MixTransport;
  readonly shared: SharedArrayBuffer | null;
  /** The feeder's writer: over the shared buffer, or bookkeeping only with 'port'. */
  readonly ring: MixRingWriter;
  /** The epoch the processor last reported flushed. */
  epoch: number;
  statsId: number;
}

interface RigOptions {
  readonly transport?: MixTransport;
  readonly sampleRate?: number;
  readonly connect?: boolean;
  readonly rolloverFrames?: number;
  readonly allocator?: MixerAllocator;
  readonly processorOptions?: unknown;
}

function makeRig(options: RigOptions = {}): Rig {
  const transport = options.transport ?? 'shared';
  const scope: Scope = { sampleRate: options.sampleRate ?? MIX_SAMPLE_RATE, currentFrame: 0 };
  const Processor = defineMixProcessorWith(FakeBase, scope, {
    allocator: options.allocator,
    rolloverFrames: options.rolloverFrames,
  });
  const processorOptions =
    'processorOptions' in options ? options.processorOptions : { transport, ring: RING };
  const processor = new Processor({ processorOptions });
  const shared =
    transport === 'shared' ? (createMixRingBuffer(RING, true) as SharedArrayBuffer) : null;
  const rig: Rig = {
    processor,
    hostPort: (processor as unknown as FakeBase).fake,
    feederPort: new FakePort(),
    scope,
    transport,
    shared,
    ring: shared === null ? createMixRingWriter(RING) : createMixRingWriter(RING, shared),
    epoch: 0,
    statsId: 0,
  };
  if (options.connect !== false) {
    send(rig, {
      type: 'connect',
      port: asPort(rig.feederPort),
      ...(shared === null ? {} : { buffer: shared }),
    });
  }
  return rig;
}

function deliver(port: FakePort, message: Record<string, unknown>): void {
  const handler = port.onmessage;
  if (handler === null) throw new Error('nothing listens on this port');
  handler({ data: message });
}

function send(rig: Rig, message: Record<string, unknown>): void {
  deliver(rig.hostPort, message);
}

function fromFeeder(rig: Rig, message: Record<string, unknown>): void {
  deliver(rig.feederPort, message);
}

// The feeder's reaction to the last `flushed`: a new epoch from the frame it names.
function followFlush(rig: Rig): Record<string, unknown> {
  const flushed = rig.feederPort.ofType('flushed').at(-1);
  if (flushed === undefined) throw new Error('the processor posted no flushed message');
  rig.epoch = flushed.epoch as number;
  rig.ring.beginEpoch(rig.epoch, flushed.frame as number);
  return flushed;
}

function seek(rig: Rig, frame: number, epoch: number = rig.epoch + 1): Record<string, unknown> {
  send(rig, { type: 'seek', epoch, frame });
  return followFlush(rig);
}

function extend(rig: Rig, lane: number, count: number): MixRingBlock {
  const info = rig.ring.laneInfo(lane);
  const samples = run(info.fingerprint, info.first + info.written, count);
  const block = rig.ring.write(lane, samples, count);
  if (rig.transport === 'port') fromFeeder(rig, { type: 'frames', block, samples });
  return block;
}

// One run per track, holding the source frames of the output frames [from, from + count).
function openTracks(rig: Rig, tracks: readonly Track[], from: number, count: number): number[] {
  const lanes: number[] = [];
  for (const t of tracks) {
    const first = Math.max(from, t.first);
    const last = Math.min(from + count, t.end);
    if (first >= last) continue;
    const lane = rig.ring.assign(t.fingerprint, first + t.shift, t.shift);
    extend(rig, lane, last - first);
    lanes.push(lane);
  }
  return lanes;
}

function prime(rig: Rig): void {
  if (rig.shared !== null) rig.ring.markPrimed(rig.epoch);
  else fromFeeder(rig, { type: 'primed', epoch: rig.epoch });
}

interface ReadyOptions extends RigOptions {
  readonly tracks?: readonly Track[];
  readonly from?: number;
  readonly frames?: number;
  readonly skip?: 'plan' | 'seek' | 'prime' | 'play';
}

// Plan sent, seek to `from`, the runs written, primed, and playing, unless `skip` leaves one out.
function readyRig(options: ReadyOptions = {}): Rig {
  const tracks = options.tracks ?? TRACKS;
  const from = options.from ?? 0;
  const rig = makeRig(options);
  if (options.skip !== 'plan') send(rig, { type: 'plan', plan: planOf(tracks) });
  if (options.skip !== 'seek') {
    seek(rig, from);
    openTracks(rig, tracks, from, options.frames ?? 4000);
    if (options.skip !== 'prime') prime(rig);
  }
  if (options.skip !== 'play') send(rig, { type: 'play' });
  return rig;
}

interface Quantum {
  readonly left: Float32Array;
  readonly right: Float32Array;
  readonly result: boolean;
}

function quantum(rig: Rig, frames = 128): Quantum {
  const left = new Float32Array(frames);
  const right = new Float32Array(frames);
  const result = rig.processor.process([], [[left, right]]);
  return { left, right, result };
}

function isSilent(output: Quantum): boolean {
  return (
    output.left.every((sample) => Object.is(sample, 0)) &&
    output.right.every((sample) => Object.is(sample, 0))
  );
}

function stats(rig: Rig): MixProcessorStats {
  rig.statsId += 1;
  send(rig, { type: 'stats', id: rig.statsId });
  const reply = rig.hostPort.ofType('stats').at(-1);
  if (reply === undefined || reply.id !== rig.statsId) throw new Error('no stats reply');
  return reply.stats as MixProcessorStats;
}

function failures(rig: Rig): string[] {
  return rig.hostPort.ofType('failed').map((message) => message.message as string);
}

function controlWord(rig: Rig, index: number): number {
  if (rig.shared === null) throw new Error('only the shared ring has shared words');
  return new Int32Array(rig.shared)[index]!;
}

const TRANSPORTS = ['shared', 'port'] as const;

// ---------------------------------------------------------------------------------------------
// The definition
// ---------------------------------------------------------------------------------------------

describe('defineMixProcessor (PR1)', () => {
  it('is registered under moviemaker-mix', () => {
    expect(MIX_PROCESSOR_NAME).toBe('moviemaker-mix');
  });

  it('extends the base class it is given, passes it the constructor options, and listens on its port', () => {
    const Processor = defineMixProcessor(FakeBase, { sampleRate: 48_000, currentFrame: 0 });
    const options = { processorOptions: { transport: 'shared', ring: RING } };

    const processor = new Processor(options);

    expect(processor).toBeInstanceOf(FakeBase);
    expect((processor as unknown as FakeBase).received).toBe(options);
    expect((processor as unknown as FakeBase).fake.onmessage).toBeTypeOf('function');
    expect(processor.process([], [[new Float32Array(128), new Float32Array(128)]])).toBe(true);
  });

  it('mixes through the public definition with the default allocator, two render quanta from the ring', () => {
    const scope = { sampleRate: 48_000, currentFrame: 0 };
    const Processor = defineMixProcessor(FakeBase, scope);
    const processor = new Processor({ processorOptions: { transport: 'shared', ring: RING } });
    const hostPort = (processor as unknown as FakeBase).fake;
    const feederPort = new FakePort();
    const buffer = createMixRingBuffer(RING, true) as SharedArrayBuffer;
    const ring = createMixRingWriter(RING, buffer);
    deliver(hostPort, { type: 'connect', port: asPort(feederPort), buffer });
    deliver(hostPort, { type: 'plan', plan: planOf(TRACKS) });
    deliver(hostPort, { type: 'seek', epoch: 1, frame: 0 });
    ring.beginEpoch(1, 0);
    const lane = ring.assign('fp-a', 0, 0);
    ring.write(lane, run('fp-a', 0, 256), 256);
    ring.markPrimed(1);
    deliver(hostPort, { type: 'play' });

    const first = new Float32Array(128);
    const second = new Float32Array(128);
    processor.process([], [[first, new Float32Array(128)]]);
    processor.process([], [[second, new Float32Array(128)]]);

    expect(first[5]).toBe(Math.fround(0.5 * value('fp-a', 5, 0)));
    expect(second[5]).toBe(Math.fround(0.5 * value('fp-a', 133, 0)));
  });

  it('reads the render quantum size from the output on every call, not 128 (PR2)', () => {
    const sizes = [1, 127, 129, 4097];
    const wrong: string[] = [];
    for (const size of sizes) {
      const rig = readyRig({ frames: 4200 });

      const output = quantum(rig, size);

      if (!output.result) wrong.push(`${size}: returned false`);
      const bad = differences(output.left, output.right, expectedBus(TRACKS, 0, size), 0);
      if (bad.length > 0) wrong.push(`${size}: frames ${bad.slice(0, 3).join(', ')}`);
      if (stats(rig).position !== size) wrong.push(`${size}: position ${stats(rig).position}`);
      if (stats(rig).quantaMixed !== 1) wrong.push(`${size}: quanta ${stats(rig).quantaMixed}`);
    }

    expect(wrong).toEqual([]);
  });
});

// ---------------------------------------------------------------------------------------------
// Mixing
// ---------------------------------------------------------------------------------------------

describe.each(TRANSPORTS)('the bus with the %s transport (PR2)', (transport) => {
  it('mixes four render quanta of 128 frames bit for bit from the ring: left stays left, right stays right', () => {
    const rig = readyRig({ transport });

    const wrong: number[] = [];
    for (let q = 0; q < 4; q++) {
      const output = quantum(rig);
      expect(output.result).toBe(true);
      wrong.push(
        ...differences(output.left, output.right, expectedBus(TRACKS, q * 128, 128), q * 128),
      );
    }

    expect(wrong).toEqual([]);
  });

  it('returns the played position in the stats and counts the quanta mixed', () => {
    const rig = readyRig({ transport });

    for (let q = 0; q < 3; q++) mixAt(rig, q * 128);

    expect(stats(rig)).toEqual({
      transport,
      playing: true,
      primed: true,
      epoch: 1,
      position: 384,
      anchor: { position: 0, contextFrame: 0 },
      quantaMixed: 3,
      framesMissing: 0,
      anchorJumps: 0,
    });
  });

  it('plays a segment starting inside a quantum from its first frame: silence before frame 48, then fp-b at source frame 12 000', () => {
    const rig = readyRig({ transport, tracks: [TRACKS[1]!], frames: 400 });

    const output = quantum(rig);

    expect(output.left.subarray(0, 48).every((sample) => sample === 0)).toBe(true);
    expect(output.left[48]).toBe(Math.fround(0.4 * value('fp-b', 12_000, 0)));
    expect(differences(output.left, output.right, expectedBus([TRACKS[1]!], 0, 128), 0)).toEqual(
      [],
    );
  });

  it('sums two overlapping segments of different fingerprints and clips the bus', () => {
    const loud = [track('fp-a', 0, 1_000_000, 0, 3), track('fp-b', 0, 1_000_000, 0, 3)];
    const rig = readyRig({ transport, tracks: loud });

    const output = quantum(rig);

    const expected = expectedBus(loud, 0, 128);
    expect(expected.some((sample) => Math.abs(sample) === 1)).toBe(true);
    expect(differences(output.left, output.right, expected, 0)).toEqual([]);
  });

  it('uses the new plan from the next call on, at the position the old one reached (PL1)', () => {
    const rig = readyRig({ transport });
    quantum(rig);
    const louder = [track('fp-a', 0, 10_000_000, 0, 0.8), TRACKS[1]!];

    send(rig, { type: 'plan', plan: planOf(louder) });
    const output = quantum(rig);

    expect(differences(output.left, output.right, expectedBus(louder, 128, 128), 128)).toEqual([]);
  });

  it('plays nothing until a plan has arrived, then plays the position it waited at', () => {
    const rig = readyRig({ transport, skip: 'plan' });

    const silent = quantum(rig);
    send(rig, { type: 'plan', plan: planOf(TRACKS) });
    const output = quantum(rig);

    expect(silent.result).toBe(true);
    expect(isSilent(silent)).toBe(true);
    expect(stats(rig).quantaMixed).toBe(1);
    expect(differences(output.left, output.right, expectedBus(TRACKS, 0, 128), 0)).toEqual([]);
  });

  it('plays a plan with no audio as silence and keeps advancing, primed', () => {
    const rig = readyRig({ transport, tracks: [] });

    const outputs = [quantum(rig), quantum(rig)];

    expect(outputs.every(isSilent)).toBe(true);
    expect(stats(rig)).toMatchObject({ position: 256, quantaMixed: 2, framesMissing: 0 });
  });
});

describe('the shared ring’s control words (PR2)', () => {
  it('publishes the play position after every call, relative to the epoch’s start', () => {
    const rig = readyRig({ from: 1000, frames: 2000 });

    const seen: number[] = [];
    for (let q = 0; q < 3; q++) {
      quantum(rig);
      seen.push(controlWord(rig, 1));
    }

    expect(seen).toEqual([128, 256, 384]);
    expect(controlWord(rig, 0)).toBe(rig.epoch);
  });
});

// ---------------------------------------------------------------------------------------------
// Silence
// ---------------------------------------------------------------------------------------------

describe('silence while the processor has nothing to play (PR2)', () => {
  it.each(['plan', 'seek', 'prime', 'play'] as const)(
    'leaves the outputs as zeros and the position where it was, with the %s left out',
    (skip) => {
      const rig = readyRig({ skip });

      const outputs = [quantum(rig), quantum(rig)];

      expect(outputs.every((output) => output.result && isSilent(output))).toBe(true);
      expect(stats(rig)).toMatchObject({ position: 0, quantaMixed: 0, framesMissing: 0 });
    },
  );

  it('plays nothing before it is connected to the ring, whatever else it holds', () => {
    const rig = makeRig({ connect: false });
    send(rig, { type: 'plan', plan: planOf(TRACKS) });
    send(rig, { type: 'play' });

    const output = quantum(rig);

    expect(output.result).toBe(true);
    expect(isSilent(output)).toBe(true);
    expect(stats(rig)).toMatchObject({ position: 0, quantaMixed: 0, primed: false });
  });

  it('stops advancing on pause, and plays on from the same frame at play', () => {
    const rig = readyRig();
    quantum(rig);
    quantum(rig);

    send(rig, { type: 'pause' });
    const paused = [quantum(rig), quantum(rig)];
    const whilePaused = stats(rig);
    send(rig, { type: 'play' });
    const resumed = quantum(rig);

    expect(paused.every((output) => output.result && isSilent(output))).toBe(true);
    expect(whilePaused).toMatchObject({ playing: false, position: 256, quantaMixed: 2 });
    expect(differences(resumed.left, resumed.right, expectedBus(TRACKS, 256, 128), 256)).toEqual(
      [],
    );
    expect(stats(rig)).toMatchObject({ playing: true, position: 384, quantaMixed: 3 });
  });

  it('does not throw for outputs without channels or frames, and does not advance', () => {
    const rig = readyRig();

    const results = [
      rig.processor.process([], []),
      rig.processor.process([], [[]]),
      rig.processor.process([], [[new Float32Array(0)]]),
    ];

    expect(results).toEqual([true, true, true]);
    expect(stats(rig)).toMatchObject({ position: 0, quantaMixed: 0 });
  });

  it('fills the left channel alone when the output has one channel', () => {
    const rig = readyRig();
    const left = new Float32Array(128);

    const result = rig.processor.process([], [[left]]);

    const expected = expectedBus(TRACKS, 0, 128);
    expect(result).toBe(true);
    expect(left.every((sample, n) => Object.is(sample, expected[n * 2]))).toBe(true);
  });
});

// ---------------------------------------------------------------------------------------------
// Missing frames
// ---------------------------------------------------------------------------------------------

describe.each(TRANSPORTS)(
  'frames the ring does not hold, with the %s transport (PR2)',
  (transport) => {
    it('plays the held frames, counts the others missing, and adds to the count call by call', () => {
      const only = [TRACKS[0]!];
      const rig = readyRig({ transport, tracks: only, frames: 300 });
      const holds = (_fingerprint: string, sourceFrame: number): boolean => sourceFrame < 300;

      const outputs = [quantum(rig), quantum(rig), quantum(rig), quantum(rig)];

      // The third call lacks frames 300 to 383, the fourth all of 384 to 511.
      expect(stats(rig).framesMissing).toBe(84 + 128);
      const wrong: number[] = [];
      outputs.forEach((output, q) => {
        wrong.push(
          ...differences(
            output.left,
            output.right,
            expectedBus(only, q * 128, 128, holds),
            q * 128,
          ),
        );
      });
      expect(wrong).toEqual([]);
      expect(outputs[2]!.left[44]).toBe(0);
      expect(outputs[2]!.left[43]).not.toBe(0);
    });

    it('counts the missing frames of every segment that lacks them', () => {
      const rig = readyRig({ transport, frames: 0 });

      quantum(rig);

      // fp-a covers 128 frames of the first call, fp-b 80 (from frame 48).
      expect(stats(rig).framesMissing).toBe(128 + 80);
    });

    it('counts after each call: 0 while the ring holds the frames, then the shortfall', () => {
      const only = [TRACKS[0]!];
      const rig = readyRig({ transport, tracks: only, frames: 200 });

      const seen: number[] = [];
      for (let q = 0; q < 3; q++) {
        quantum(rig);
        seen.push(stats(rig).framesMissing);
      }

      expect(seen).toEqual([0, 56, 184]);
    });

    it('restarts the count at a seek', () => {
      const rig = readyRig({ transport, frames: 0 });
      quantum(rig);
      expect(stats(rig).framesMissing).toBeGreaterThan(0);

      seek(rig, 5000);

      expect(stats(rig).framesMissing).toBe(0);
    });
  },
);

it('keeps the missing count in the ring’s fourth control word (RB5)', () => {
  const rig = readyRig({ tracks: [TRACKS[0]!], frames: 100 });

  quantum(rig);

  expect(controlWord(rig, 3)).toBe(28);
});

// ---------------------------------------------------------------------------------------------
// Seek
// ---------------------------------------------------------------------------------------------

describe.each(TRANSPORTS)('seek with the %s transport (SK2, SK4)', (transport) => {
  it('posts flushed to the feeder with the epoch and the frame, once, and stays silent and in place until primed', () => {
    const rig = readyRig({ transport });
    for (let q = 0; q < 3; q++) quantum(rig);

    send(rig, { type: 'seek', epoch: 2, frame: 5000 });
    const silent = quantum(rig);

    expect(rig.feederPort.ofType('flushed')).toEqual([
      { type: 'flushed', epoch: 1, frame: 0 },
      { type: 'flushed', epoch: 2, frame: 5000 },
    ]);
    expect(silent.result).toBe(true);
    expect(isSilent(silent)).toBe(true);
    expect(stats(rig)).toMatchObject({
      epoch: 2,
      position: 5000,
      primed: false,
      quantaMixed: 0,
      anchor: null,
    });
  });

  it('resumes at exactly the new frame once primed, the anchor there', () => {
    const rig = readyRig({ transport });
    for (let q = 0; q < 3; q++) quantum(rig);

    seek(rig, 5000, 2);
    openTracks(rig, TRACKS, 5000, 1000);
    quantum(rig);
    prime(rig);
    rig.scope.currentFrame = 7000;
    const output = quantum(rig);

    expect(differences(output.left, output.right, expectedBus(TRACKS, 5000, 128), 5000)).toEqual(
      [],
    );
    expect(stats(rig)).toMatchObject({
      position: 5128,
      quantaMixed: 1,
      anchor: { position: 5000, contextFrame: 7000 },
    });
  });

  it('never plays a frame of an earlier epoch: the old runs are in the ring, and nothing from them is heard', () => {
    const rig = readyRig({ transport, frames: 1500 });
    quantum(rig);

    seek(rig, 200);
    prime(rig);
    const output = quantum(rig);

    // Both segments cover the whole call and the new epoch wrote nothing.
    expect(isSilent(output)).toBe(true);
    expect(stats(rig).framesMissing).toBe(256);
  });

  it('plays an old epoch’s frames again only when the feeder has written them under the new epoch', () => {
    const rig = readyRig({ transport, frames: 1500 });
    quantum(rig);

    seek(rig, 200);
    openTracks(rig, TRACKS, 200, 400);
    prime(rig);
    const output = quantum(rig);

    expect(differences(output.left, output.right, expectedBus(TRACKS, 200, 128), 200)).toEqual([]);
    expect(stats(rig).framesMissing).toBe(0);
  });

  it('seeks again while not primed, the later epoch counting', () => {
    const rig = readyRig({ transport });

    seek(rig, 1000);
    seek(rig, 2000);
    openTracks(rig, TRACKS, 2000, 500);
    prime(rig);
    const output = quantum(rig);

    expect(rig.feederPort.ofType('flushed').map((m) => [m.epoch, m.frame])).toEqual([
      [1, 0],
      [2, 1000],
      [3, 2000],
    ]);
    expect(differences(output.left, output.right, expectedBus(TRACKS, 2000, 128), 2000)).toEqual(
      [],
    );
  });
});

describe('the epoch a seek uses (SK2)', () => {
  it.each([
    ['above the current one', 5, 5],
    ['the current one', 1, 2],
    ['below the current one', 0, 2],
  ])(
    'is the requested one when it is %s, or the current plus one otherwise: asked %i, used %i',
    (_label, requested, used) => {
      const rig = readyRig();

      send(rig, { type: 'seek', epoch: requested, frame: 100 });

      expect(rig.feederPort.ofType('flushed').at(-1)).toEqual({
        type: 'flushed',
        epoch: used,
        frame: 100,
      });
      expect(stats(rig).epoch).toBe(used);
      expect(controlWord(rig, 0)).toBe(used);
    },
  );

  it('applies a seek that came before the connection when it connects, and flushes then', () => {
    const rig = makeRig({ connect: false });
    send(rig, { type: 'seek', epoch: 3, frame: 777 });

    send(rig, { type: 'connect', port: asPort(rig.feederPort), buffer: rig.shared! });

    expect(rig.feederPort.ofType('flushed')).toEqual([{ type: 'flushed', epoch: 3, frame: 777 }]);
    expect(controlWord(rig, 0)).toBe(3);
    expect(stats(rig)).toMatchObject({ epoch: 3, position: 777 });
  });

  it.each([
    ['a negative frame', { epoch: 2, frame: -1 }],
    ['a fractional frame', { epoch: 2, frame: 1.5 }],
    ['a fractional epoch', { epoch: 1.5, frame: 10 }],
  ])(
    'fails on a seek with %s, before it connects too, and stays where it was',
    (_label, seekMessage) => {
      const rig = makeRig({ connect: false });

      send(rig, { type: 'seek', ...seekMessage });

      expect(failures(rig)).toHaveLength(1);
      expect(stats(rig)).toMatchObject({ epoch: 0, position: 0 });
    },
  );
});

// ---------------------------------------------------------------------------------------------
// The anchor
// ---------------------------------------------------------------------------------------------

describe('the anchor (PR6)', () => {
  it('is taken at the first mixed call after a seek, not at the seek or the priming, and kept until the next seek or play', () => {
    const rig = readyRig({ skip: 'prime' });
    rig.scope.currentFrame = 100;
    expect(stats(rig).anchor).toBeNull();

    prime(rig);
    rig.scope.currentFrame = 4096;
    quantum(rig);
    rig.scope.currentFrame = 4224;
    quantum(rig);

    expect(stats(rig).anchor).toEqual({ position: 0, contextFrame: 4096 });
  });

  it('is taken again at the first mixed call after a pause and a play', () => {
    const rig = readyRig();
    rig.scope.currentFrame = 1000;
    quantum(rig);
    quantum(rig);

    send(rig, { type: 'pause' });
    rig.scope.currentFrame = 9000;
    quantum(rig);
    send(rig, { type: 'play' });
    rig.scope.currentFrame = 9500;
    expect(stats(rig).anchor).toEqual({ position: 0, contextFrame: 1000 });
    rig.scope.currentFrame = 9728;
    quantum(rig);

    expect(stats(rig).anchor).toEqual({ position: 256, contextFrame: 9728 });
  });

  it('is taken again at the first mixed call after a seek, at the frame the seek named', () => {
    const rig = readyRig();
    quantum(rig);

    rig.scope.currentFrame = 20_000;
    seek(rig, 2000);
    openTracks(rig, TRACKS, 2000, 500);
    rig.scope.currentFrame = 21_000;
    prime(rig);
    rig.scope.currentFrame = 22_000;
    quantum(rig);

    expect(stats(rig).anchor).toEqual({ position: 2000, contextFrame: 22_000 });
  });

  it('is not moved by a play while already playing', () => {
    const rig = readyRig();
    rig.scope.currentFrame = 300;
    quantum(rig);

    send(rig, { type: 'play' });
    rig.scope.currentFrame = 428;
    quantum(rig);

    expect(stats(rig).anchor).toEqual({ position: 0, contextFrame: 300 });
  });
});

// ---------------------------------------------------------------------------------------------
// The jump anchors
// ---------------------------------------------------------------------------------------------

interface PostedAnchor {
  readonly epoch: number;
  readonly position: number;
  readonly contextFrame: number;
  readonly reason: string;
}

function anchorsPosted(rig: Rig): PostedAnchor[] {
  return rig.hostPort.ofType('anchor').map((message) => message.anchor as PostedAnchor);
}

// One call mixing `frames` frames with the context at `currentFrame`.
function mixAt(rig: Rig, currentFrame: number, frames = 128): void {
  rig.scope.currentFrame = currentFrame;
  quantum(rig, frames);
}

// A call that mixes nothing: its output has no frames.
function emptyCallAt(rig: Rig, currentFrame: number): void {
  rig.scope.currentFrame = currentFrame;
  rig.processor.process([], [[new Float32Array(0)]]);
}

describe.each(TRANSPORTS)(
  'the jump anchors over the %s transport (AN1 to AN3, AN5)',
  (transport) => {
    it.each([
      ['4 quanta', 4],
      ['8 quanta', 8],
    ])(
      'takes a jump anchor when the context ran %s ahead of the frames mixed',
      (_label, quanta) => {
        const rig = readyRig({ transport });
        const jumped = 128 + quanta * 128;

        mixAt(rig, 0);
        mixAt(rig, jumped);
        mixAt(rig, jumped + 128);
        mixAt(rig, jumped + 256);

        expect(anchorsPosted(rig)).toEqual([
          { epoch: rig.epoch, position: 0, contextFrame: 0, reason: 'start' },
          { epoch: rig.epoch, position: 128, contextFrame: jumped, reason: 'jump' },
        ]);
        expect(stats(rig)).toMatchObject({
          anchorJumps: 1,
          anchor: { position: 0, contextFrame: 0 },
        });
      },
    );

    it('takes the start anchor at the first mixed call and posts it once, whatever the context frame', () => {
      const rig = readyRig({ transport });

      mixAt(rig, 5_000);
      mixAt(rig, 5_128);

      expect(anchorsPosted(rig)).toEqual([
        { epoch: rig.epoch, position: 0, contextFrame: 5_000, reason: 'start' },
      ]);
      expect(stats(rig).anchorJumps).toBe(0);
    });

    it('takes none while every call starts where the previous one ended, of 128 frames or of 127 then 129', () => {
      const rig = readyRig({ transport });

      mixAt(rig, 1_000);
      mixAt(rig, 1_128);
      mixAt(rig, 1_256, 127);
      mixAt(rig, 1_383, 129);
      mixAt(rig, 1_512);

      expect(anchorsPosted(rig).map((anchor) => anchor.reason)).toEqual(['start']);
      expect(stats(rig).anchorJumps).toBe(0);
    });

    it('judges a jump by the previous call’s own frame count, not by 128', () => {
      const rig = readyRig({ transport });

      mixAt(rig, 100, 64);
      mixAt(rig, 164, 64);
      mixAt(rig, 228, 300);
      mixAt(rig, 528);
      mixAt(rig, 657);

      expect(anchorsPosted(rig)).toEqual([
        { epoch: rig.epoch, position: 0, contextFrame: 100, reason: 'start' },
        { epoch: rig.epoch, position: 556, contextFrame: 657, reason: 'jump' },
      ]);
    });

    it('takes a jump for one frame too many and for one frame too few', () => {
      const rig = readyRig({ transport });

      mixAt(rig, 1_000);
      mixAt(rig, 1_129);
      mixAt(rig, 1_256);

      const taken = anchorsPosted(rig).map(({ position, contextFrame }) => [
        position,
        contextFrame,
      ]);
      expect(taken).toEqual([
        [0, 1_000],
        [128, 1_129],
        [256, 1_256],
      ]);
      expect(stats(rig).anchorJumps).toBe(2);
    });

    it('takes one anchor for each jump, in the order of the calls, and counts them', () => {
      const rig = readyRig({ transport });

      mixAt(rig, 0);
      mixAt(rig, 640);
      mixAt(rig, 768);
      mixAt(rig, 1_792);
      mixAt(rig, 1_920);

      expect(
        anchorsPosted(rig).map(({ position, contextFrame, reason }) => [
          position,
          contextFrame,
          reason,
        ]),
      ).toEqual([
        [0, 0, 'start'],
        [128, 640, 'jump'],
        [384, 1_792, 'jump'],
      ]);
      expect(stats(rig)).toMatchObject({
        anchorJumps: 2,
        anchor: { position: 0, contextFrame: 0 },
      });
    });

    it('judges against the previous mixed call: a call that mixed nothing in between neither breaks nor moves the chain', () => {
      const rig = readyRig({ transport });

      mixAt(rig, 0);
      emptyCallAt(rig, 256);
      mixAt(rig, 128);
      emptyCallAt(rig, 256);
      mixAt(rig, 640);

      expect(
        anchorsPosted(rig).map(({ position, contextFrame, reason }) => [
          position,
          contextFrame,
          reason,
        ]),
      ).toEqual([
        [0, 0, 'start'],
        [256, 640, 'jump'],
      ]);
    });

    it('takes no anchor at a call without output while playing, and the next mixed call sees the frames it spanned as a jump', () => {
      const rig = readyRig({ transport });

      mixAt(rig, 0);
      const before = rig.hostPort.sent.length;
      emptyCallAt(rig, 128);
      rig.processor.process([], []);
      const during = rig.hostPort.sent.length;
      mixAt(rig, 384);

      expect([before, during]).toEqual([1, 1]);
      expect(anchorsPosted(rig).at(-1)).toEqual({
        epoch: rig.epoch,
        position: 128,
        contextFrame: 384,
        reason: 'jump',
      });
    });

    it('takes none while paused or not primed, and the first mixed call after a play or a prime is a start anchor', () => {
      const rig = readyRig({ transport });
      mixAt(rig, 1_000);
      mixAt(rig, 1_128);

      send(rig, { type: 'pause' });
      mixAt(rig, 9_000);
      mixAt(rig, 20_000);
      const paused = anchorsPosted(rig).length;
      send(rig, { type: 'play' });
      mixAt(rig, 30_000);
      mixAt(rig, 30_128);

      expect(paused).toBe(1);
      expect(
        anchorsPosted(rig).map(({ position, contextFrame, reason }) => [
          position,
          contextFrame,
          reason,
        ]),
      ).toEqual([
        [0, 1_000, 'start'],
        [256, 30_000, 'start'],
      ]);
      expect(stats(rig)).toMatchObject({
        anchorJumps: 0,
        anchor: { position: 256, contextFrame: 30_000 },
      });

      const waiting = readyRig({ transport, skip: 'prime' });
      mixAt(waiting, 100);
      mixAt(waiting, 5_000);
      const unprimed = anchorsPosted(waiting).length;
      prime(waiting);
      mixAt(waiting, 7_000);
      mixAt(waiting, 7_128);

      expect(unprimed).toBe(0);
      expect(anchorsPosted(waiting)).toEqual([
        { epoch: waiting.epoch, position: 0, contextFrame: 7_000, reason: 'start' },
      ]);
    });

    it('starts a new epoch at a seek: the next mixed call is a start anchor of that epoch and the jump count is zero', () => {
      const rig = readyRig({ transport });
      mixAt(rig, 0);
      mixAt(rig, 640);
      const firstEpoch = rig.epoch;
      expect(stats(rig).anchorJumps).toBe(1);

      seek(rig, 2_000);
      openTracks(rig, TRACKS, 2_000, 500);
      prime(rig);
      const reset = stats(rig).anchorJumps;
      mixAt(rig, 50_000);
      mixAt(rig, 50_128);

      expect(reset).toBe(0);
      expect(anchorsPosted(rig).at(-1)).toEqual({
        epoch: rig.epoch,
        position: 2_000,
        contextFrame: 50_000,
        reason: 'start',
      });
      expect(rig.epoch).toBe(firstEpoch + 1);
      expect(anchorsPosted(rig)).toHaveLength(3);
      expect(stats(rig)).toMatchObject({ anchorJumps: 0, anchor: { position: 2_000 } });
    });

    it('takes a start anchor of the next epoch when a long play rolls over, whatever the context frame then', () => {
      const rig = readyRig({ transport, rolloverFrames: 1_024, frames: 3_000 });
      const firstEpoch = rig.epoch;

      for (let q = 0; q < 8; q++) mixAt(rig, 10_000 + q * 128);
      followFlush(rig);
      openTracks(rig, TRACKS, 1_024, 500);
      prime(rig);
      mixAt(rig, 90_000);
      mixAt(rig, 90_128);

      expect(
        anchorsPosted(rig).map(({ epoch, position, contextFrame, reason }) => [
          epoch,
          position,
          contextFrame,
          reason,
        ]),
      ).toEqual([
        [firstEpoch, 0, 10_000, 'start'],
        [firstEpoch + 1, 1_024, 90_000, 'start'],
      ]);
      expect(stats(rig).anchorJumps).toBe(0);
    });

    it('posts nothing after the start anchor over 10 000 calls without a jump', () => {
      const rig = readyRig({ transport, frames: 2_000 });
      const lanes = [0, 1];
      mixAt(rig, 4_096);

      for (let call = 1; call <= 10_000; call++) {
        for (const lane of lanes) extend(rig, lane, 128);
        rig.scope.currentFrame = 4_096 + call * 128;
        if (!quantum(rig).result) throw new Error(`call ${call} returned false`);
      }

      expect(rig.hostPort.sent.map(({ message }) => message.type)).toEqual(['anchor']);
      expect(stats(rig)).toMatchObject({ quantaMixed: 10_001, anchorJumps: 0 });
    });
  },
);

// ---------------------------------------------------------------------------------------------
// No allocation
// ---------------------------------------------------------------------------------------------

describe('no allocation per call once running (PR3, PR4)', () => {
  function countingAllocator(): {
    readonly allocator: MixerAllocator;
    readonly made: string[];
  } {
    const made: string[] = [];
    return {
      made,
      allocator: {
        float32(length) {
          made.push(`float32:${length}`);
          return new Float32Array(length);
        },
        float64(length) {
          made.push(`float64:${length}`);
          return new Float64Array(length);
        },
      },
    };
  }

  it('allocates the mixer’s two buffers and a scratch block of 2 × 128 floats at construction, and nothing else', () => {
    const { allocator, made } = countingAllocator();

    makeRig({ allocator });

    expect([...made].sort()).toEqual(['float32:256', 'float32:8192', 'float64:8192']);
  });

  it('builds one schedule per plan message: one at the first mix, and none over 10 000 further calls', () => {
    const { allocator, made } = countingAllocator();
    const rig = readyRig({ allocator, frames: 2000 });
    const lanes = [0, 1];
    quantum(rig);
    const afterFirst = made.length;

    for (let call = 0; call < 10_000; call++) {
      for (const lane of lanes) extend(rig, lane, 128);
      if (!quantum(rig).result) throw new Error(`call ${call} returned false`);
    }

    expect(afterFirst).toBe(4);
    expect(made[3]).toBe('float64:6');
    expect(made.length).toBe(afterFirst);
    expect(stats(rig).quantaMixed).toBe(10_001);
  });

  it('builds a second schedule for the next plan message, even with the same content, and none for the calls after it', () => {
    const { allocator, made } = countingAllocator();
    const rig = readyRig({ allocator });
    quantum(rig);
    const afterFirst = made.length;

    send(rig, { type: 'plan', plan: planOf(TRACKS) });
    quantum(rig);
    const afterSecond = made.length;
    for (let call = 0; call < 500; call++) quantum(rig);

    expect(afterSecond).toBe(afterFirst + 1);
    expect(made.length).toBe(afterSecond);
  });

  it('grows its scratch block once for a larger call, and not again for the same size', () => {
    const { allocator, made } = countingAllocator();
    const rig = readyRig({ allocator, frames: 4000 });
    quantum(rig);
    const before = made.filter((entry) => entry.startsWith('float32')).length;

    quantum(rig, 300);
    quantum(rig, 300);
    quantum(rig, 200);

    expect(made.filter((entry) => entry.startsWith('float32')).slice(before)).toEqual([
      'float32:600',
    ]);
  });
});

// ---------------------------------------------------------------------------------------------
// Failure
// ---------------------------------------------------------------------------------------------

describe('failure (PR5)', () => {
  const broken = [track('fp-a', 0, 1_000_000, 0, 1)].map((t) => ({
    ...t,
    segment: { ...t.segment, start: -125 },
  }));

  it('reports a throwing mix once, outputs silence, and returns false from then on', () => {
    const rig = readyRig({ tracks: broken });

    const first = quantum(rig);
    const second = quantum(rig);

    expect(first.result).toBe(false);
    expect(second.result).toBe(false);
    expect(isSilent(first) && isSilent(second)).toBe(true);
    expect(failures(rig)).toHaveLength(1);
    expect(failures(rig)[0]).toMatch(/RangeError.*start/);
  });

  it('stops playing, ignores later messages, and still answers stats', () => {
    const rig = readyRig({ tracks: broken });
    quantum(rig);

    send(rig, { type: 'plan', plan: planOf(TRACKS) });
    send(rig, { type: 'play' });
    send(rig, { type: 'seek', epoch: 9, frame: 4000 });

    expect(quantum(rig).result).toBe(false);
    expect(stats(rig)).toMatchObject({ playing: false, epoch: 1 });
    expect(rig.feederPort.ofType('flushed')).toHaveLength(1);
    expect(failures(rig)).toHaveLength(1);
  });

  it('reports a worklet scope not at 48 000 Hz when constructed, and stays silent, whatever it is given', () => {
    const rig = makeRig({ sampleRate: 44_100 });
    send(rig, { type: 'plan', plan: planOf(TRACKS) });
    send(rig, { type: 'seek', epoch: 1, frame: 0 });
    send(rig, { type: 'play' });

    const output = quantum(rig);

    expect(failures(rig)).toHaveLength(1);
    expect(failures(rig)[0]).toMatch(/48000.*44100/);
    expect(output.result).toBe(false);
    expect(isSilent(output)).toBe(true);
  });

  it.each([
    ['no processorOptions', { processorOptions: undefined }],
    ['an unknown transport', { processorOptions: { transport: 'pipe', ring: RING } }],
    ['no ring options', { processorOptions: { transport: 'shared' } }],
    [
      'a ring with no frames',
      { processorOptions: { transport: 'shared', ring: { readAhead: 0, lanes: 4 } } },
    ],
  ])('reports %s when constructed and stays silent', (_label, options) => {
    const rig = makeRig({ ...options, connect: false });

    expect(failures(rig)).toHaveLength(1);
    expect(rig.processor.process([], [[new Float32Array(128), new Float32Array(128)]])).toBe(false);
  });

  it('reports a shared connection that carries no buffer, and one whose buffer is the wrong size', () => {
    const missing = makeRig({ connect: false });
    send(missing, { type: 'connect', port: asPort(missing.feederPort) });
    const wrong = makeRig({ connect: false });
    send(wrong, {
      type: 'connect',
      port: asPort(wrong.feederPort),
      buffer: new SharedArrayBuffer(64),
    });

    expect(failures(missing)).toHaveLength(1);
    expect(failures(wrong)).toHaveLength(1);
    expect(missing.feederPort.onmessage).toBeNull();
    expect(wrong.feederPort.onmessage).toBeNull();
  });

  it('reports a block that does not continue its run, and goes silent', () => {
    const rig = readyRig({ transport: 'port' });
    const block: MixRingBlock = {
      lane: 0,
      epoch: rig.epoch,
      fingerprint: 'fp-a',
      first: 0,
      shift: 0,
      at: 500,
      frames: 10,
    };

    fromFeeder(rig, { type: 'frames', block, samples: new Float32Array(20) });

    expect(failures(rig)).toHaveLength(1);
    expect(failures(rig)[0]).toMatch(/does not continue/);
    expect(quantum(rig).result).toBe(false);
  });

  it('ignores messages that are not objects or have an unknown type', () => {
    const rig = readyRig();

    for (const junk of [null, 7, 'play', { type: 'dance' }, {}]) {
      rig.hostPort.onmessage!({ data: junk });
      rig.feederPort.onmessage!({ data: junk });
    }

    expect(failures(rig)).toEqual([]);
    expect(stats(rig)).toMatchObject({ playing: true, epoch: 1 });
  });
});

// ---------------------------------------------------------------------------------------------
// The port transport
// ---------------------------------------------------------------------------------------------

describe('the port transport (TR3)', () => {
  it('copies each block into its private ring and transfers the buffer back, once, for reuse', () => {
    const rig = makeRig({ transport: 'port' });
    send(rig, { type: 'plan', plan: planOf(TRACKS) });
    seek(rig, 0);
    const lane = rig.ring.assign('fp-a', 0, 0);
    const buffers: ArrayBuffer[] = [];
    for (let block = 0; block < 3; block++) {
      const samples = run('fp-a', block * 100, 100);
      buffers.push(samples.buffer as ArrayBuffer);
      fromFeeder(rig, { type: 'frames', block: rig.ring.write(lane, samples, 100), samples });
    }

    const returned = rig.feederPort.sent.filter(({ message }) => message.type === 'returned');

    expect(returned.map(({ message }) => message.buffer)).toEqual(buffers);
    returned.forEach(({ message, transfer }, i) => {
      expect(message.buffer).toBe(buffers[i]);
      expect(transfer).toEqual([buffers[i]]);
    });
  });

  it('mixes what its private ring holds, the blocks of one run joined', () => {
    const rig = makeRig({ transport: 'port' });
    send(rig, { type: 'plan', plan: planOf([TRACKS[0]!]) });
    seek(rig, 0);
    const lane = rig.ring.assign('fp-a', 0, 0);
    extend(rig, lane, 100);
    extend(rig, lane, 100);
    extend(rig, lane, 100);
    prime(rig);
    send(rig, { type: 'play' });

    const output = quantum(rig);

    expect(differences(output.left, output.right, expectedBus([TRACKS[0]!], 0, 128), 0)).toEqual(
      [],
    );
  });

  it('does not mix a block of an earlier epoch, and returns its buffer', () => {
    const rig = readyRig({ transport: 'port', frames: 0 });
    const staleLane = rig.ring.assign('fp-a', 0, 0);
    const staleSamples = new Float32Array(256).fill(0.9);
    const staleBlock = rig.ring.write(staleLane, staleSamples, 128);

    seek(rig, 5000);
    openTracks(rig, TRACKS, 5000, 1000);
    prime(rig);
    fromFeeder(rig, { type: 'frames', block: staleBlock, samples: staleSamples });
    const output = quantum(rig);

    expect(differences(output.left, output.right, expectedBus(TRACKS, 5000, 128), 5000)).toEqual(
      [],
    );
    expect(rig.feederPort.ofType('returned').at(-1)?.buffer).toBe(staleSamples.buffer);
  });

  it('primes only the epoch it names: a late primed of an older epoch leaves the newer primed', () => {
    const rig = readyRig({ transport: 'port' });

    seek(rig, 1000);
    openTracks(rig, TRACKS, 1000, 500);
    prime(rig);
    fromFeeder(rig, { type: 'primed', epoch: 1 });
    fromFeeder(rig, { type: 'primed', epoch: 7 });

    expect(stats(rig).primed).toBe(true);
    expect(quantum(rig).result).toBe(true);
    expect(stats(rig).quantaMixed).toBe(1);
  });

  it('is not primed by a primed message of another epoch', () => {
    const rig = readyRig({ transport: 'port', skip: 'prime' });

    fromFeeder(rig, { type: 'primed', epoch: rig.epoch + 1 });

    expect(stats(rig).primed).toBe(false);
    expect(isSilent(quantum(rig))).toBe(true);
  });

  it('posts the play position to the feeder every 8 render quanta, in frames from the epoch’s start', () => {
    const rig = readyRig({ transport: 'port', from: 1000, frames: 4000 });
    const positions = (): unknown[] => rig.feederPort.ofType('position');

    const seen: unknown[][] = [];
    for (let q = 1; q <= 17; q++) {
      quantum(rig);
      if (q === 7 || q === 8 || q === 9 || q === 16 || q === 17) seen.push([...positions()]);
    }

    expect(MIX_POSITION_QUANTA).toBe(8);
    expect(seen.map((list) => list.length)).toEqual([0, 1, 1, 2, 2]);
    expect(positions()).toEqual([
      { type: 'position', epoch: 1, played: 1024 },
      { type: 'position', epoch: 1, played: 2048 },
    ]);
  });

  it.each(TRANSPORTS)(
    'counts one render quantum per mixed call whatever its size, so the 8th call posts the position (%s transport)',
    (transport) => {
      const rig = readyRig({ transport, frames: 6000 });
      const sizes = [1, 127, 129, 4097, 1, 127, 129, 1];

      for (const size of sizes.slice(0, 7)) quantum(rig, size);
      const before = stats(rig);
      quantum(rig, sizes[7]);
      const after = stats(rig);

      const total = sizes.reduce((sum, size) => sum + size, 0);
      expect([before.quantaMixed, before.position]).toEqual([7, total - 1]);
      expect([after.quantaMixed, after.position]).toEqual([8, total]);
      expect(rig.feederPort.ofType('position')).toEqual(
        transport === 'port' ? [{ type: 'position', epoch: 1, played: total }] : [],
      );
    },
  );

  it('counts its 8 quanta only for calls that mixed: pausing and waiting for a prime post nothing', () => {
    const rig = readyRig({ transport: 'port', skip: 'prime' });
    for (let q = 0; q < 20; q++) quantum(rig);
    prime(rig);
    for (let q = 0; q < 7; q++) quantum(rig);
    send(rig, { type: 'pause' });
    for (let q = 0; q < 20; q++) quantum(rig);
    expect(rig.feederPort.ofType('position')).toEqual([]);

    send(rig, { type: 'play' });
    quantum(rig);

    expect(rig.feederPort.ofType('position')).toEqual([
      { type: 'position', epoch: 1, played: 1024 },
    ]);
  });

  it('posts no position with the shared transport', () => {
    const rig = readyRig({ transport: 'shared', frames: 4000 });

    for (let q = 0; q < 20; q++) quantum(rig);

    expect(rig.feederPort.ofType('position')).toEqual([]);
  });

  it('puts the same bus out as the shared transport for one run of seeks and quanta (TR4)', () => {
    const play = (transport: MixTransport): Float32Array[] => {
      const rig = readyRig({ transport });
      const outputs: Float32Array[] = [];
      const take = (): void => {
        const output = quantum(rig, 100);
        outputs.push(output.left, output.right);
      };
      take();
      take();
      seek(rig, 3000);
      openTracks(rig, TRACKS, 3000, 1000);
      prime(rig);
      take();
      take();
      return outputs;
    };

    const shared = play('shared');
    const port = play('port');

    expect(shared.length).toBe(port.length);
    expect(shared.map((output, i) => output.every((s, n) => Object.is(s, port[i]![n])))).toEqual(
      shared.map(() => true),
    );
    expect(shared.some((output) => output.some((s) => s !== 0))).toBe(true);
  });

  it('ignores a frames message with the shared transport', () => {
    const rig = readyRig({ transport: 'shared' });

    fromFeeder(rig, {
      type: 'frames',
      block: { lane: 0, epoch: 1, fingerprint: 'fp-a', first: 0, shift: 0, at: 0, frames: 1 },
      samples: new Float32Array(2),
    });

    expect(failures(rig)).toEqual([]);
    expect(rig.feederPort.ofType('returned')).toEqual([]);
  });
});

// ---------------------------------------------------------------------------------------------
// Epoch rollover
// ---------------------------------------------------------------------------------------------

describe('a long play from one seek (SK5, RB5)', () => {
  it('starts a new epoch at its position once the play reaches the limit, and resumes there when primed', () => {
    const rig = readyRig({ rolloverFrames: 1024, frames: 3000 });

    for (let q = 0; q < 7; q++) quantum(rig);
    expect(rig.feederPort.ofType('flushed')).toHaveLength(1);
    const eighth = quantum(rig);
    const flushed = rig.feederPort.ofType('flushed');
    const waiting = quantum(rig);
    const waitingStats = stats(rig);
    followFlush(rig);
    openTracks(rig, TRACKS, 1024, 500);
    prime(rig);
    const resumed = quantum(rig);

    expect(differences(eighth.left, eighth.right, expectedBus(TRACKS, 896, 128), 896)).toEqual([]);
    expect(flushed.at(-1)).toEqual({ type: 'flushed', epoch: 2, frame: 1024 });
    expect(isSilent(waiting)).toBe(true);
    expect(waitingStats).toMatchObject({
      epoch: 2,
      position: 1024,
      primed: false,
      quantaMixed: 0,
      anchor: null,
    });
    expect(differences(resumed.left, resumed.right, expectedBus(TRACKS, 1024, 128), 1024)).toEqual(
      [],
    );
    expect(stats(rig).anchor).toEqual({ position: 1024, contextFrame: 0 });
  });
});

// ---------------------------------------------------------------------------------------------
// Connection and close
// ---------------------------------------------------------------------------------------------

describe('connection and close', () => {
  it('refuses a second connection and keeps the first', () => {
    const rig = readyRig();
    const second = new FakePort();

    send(rig, { type: 'connect', port: asPort(second), buffer: new SharedArrayBuffer(8) });

    expect(second.onmessage).toBeNull();
    expect(rig.feederPort.onmessage).toBeTypeOf('function');
    expect(failures(rig)).toEqual([]);
    expect(quantum(rig).result).toBe(true);
    expect(stats(rig).quantaMixed).toBe(1);
  });

  it('on close stops listening, closes the feeder port, outputs silence, and returns false', () => {
    const rig = readyRig();
    quantum(rig);

    send(rig, { type: 'close' });
    const output = quantum(rig);

    expect(output.result).toBe(false);
    expect(isSilent(output)).toBe(true);
    expect(rig.feederPort.closed).toBe(true);
    expect(rig.feederPort.onmessage).toBeNull();
    expect(rig.hostPort.onmessage).toBeNull();
  });

  it('returns true until close: a thousand calls of a playing processor', () => {
    const rig = readyRig({ frames: 2000 });

    const results = new Set<boolean>();
    for (let call = 0; call < 1000; call++) {
      for (const lane of [0, 1]) extend(rig, lane, 128);
      results.add(quantum(rig).result);
    }

    expect([...results]).toEqual([true]);
  });
});
