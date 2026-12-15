import { asAssetId, asClipId } from '@moviemaker/core';
import type { AudioSegment } from '@moviemaker/core';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createAudioMixer, startMixFeeder } from './index';
import type {
  MixPlan,
  MixSource,
  MixTransport,
  PreparedAudio,
  PreparedAudioFailureCode,
  PreparedAudioResult,
  PreparedAudioSource,
} from './index';
import { MIX_FEEDER_BLOCKS_PER_LANE, MIX_FEEDER_CHECK_MS, startMixFeederWith } from './mix-feeder';
import { defineMixProcessorWith } from './mix-processor';
import {
  createMixRingBuffer,
  createMixRingReader,
  createMixRingWriter,
  laneHeaderOffset,
  mixRingLayout,
} from './mix-ring';
import type { MixRingBlock, MixRingOptions, MixRingReader, MixRingWriter } from './mix-ring';

// The feeder runs against a fake scope and fake ports whose messages are delivered by hand, a fake
// prepared audio source that waits, fails, and counts on demand, and the real ring. The processor is
// played by the test (and, in the end-to-end tests, by the real one). Every expectation is computed
// from the rules, never read back from the feeder.

const READ_AHEAD = 24_000;
const LANES = 4;
const TRANSPORTS = ['shared', 'port'] as const;
const HUGE = 10_000_000;
const MAX_READS = 5_000;

// ---------------------------------------------------------------------------------------------
// Plans: 125 µs is 6 frames, so segments are written in frames that are multiples of 6
// ---------------------------------------------------------------------------------------------

function us(frames: number): number {
  if (frames % 6 !== 0) throw new Error(`${frames} frames are not a whole number of µs`);
  return (frames / 6) * 125;
}

interface SegmentSpec {
  readonly fingerprint: string;
  /** The output frames [from, to) the segment covers, and the source frame its first frame reads. */
  readonly from: number;
  readonly to: number;
  readonly src: number;
  readonly speed?: number;
  readonly level?: number;
}

function seg(spec: SegmentSpec): AudioSegment {
  const speed = spec.speed ?? 1;
  const sourceIn = us(spec.src);
  return {
    kind: 'music',
    clipId: asClipId('clip'),
    assetId: asAssetId('asset'),
    fingerprint: spec.fingerprint,
    start: us(spec.from),
    end: us(spec.to),
    mapping: { in: sourceIn, out: sourceIn + (us(spec.to) - us(spec.from)) * speed, speed },
    pitch: 'preserve',
    gain: { level: spec.level ?? 1, ramps: [] },
  };
}

function planOf(...specs: SegmentSpec[]): MixPlan {
  return { audio: specs.map(seg) };
}

// One long segment of fp-a, source frame = output frame.
const LONG_A: SegmentSpec = { fingerprint: 'fp-a', from: 0, to: 240_000, src: 0 };

// ---------------------------------------------------------------------------------------------
// Sample values, a seeded random source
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

function seededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296;
  };
}

// ---------------------------------------------------------------------------------------------
// The fake PreparedAudioSource: computed samples, counted calls, waits and failures on demand
// ---------------------------------------------------------------------------------------------

interface ReadCall {
  readonly fingerprint: string;
  readonly start: number;
  readonly frames: number;
  readonly samples: Float32Array;
  readonly signal: AbortSignal | undefined;
}

interface Gated {
  readonly label: string;
  release(): void;
}

function failure<T>(code: PreparedAudioFailureCode, message: string): PreparedAudioResult<T> {
  return { ok: false, failure: { code, message } };
}

class FakeAudio {
  readonly opens: { readonly fingerprint: string; readonly signal: AbortSignal | undefined }[] = [];
  readonly reads: ReadCall[] = [];
  readonly readers: { readonly fingerprint: string; closeCalls: number }[] = [];
  readonly pending: Gated[] = [];
  readonly openFailures = new Map<string, PreparedAudioFailureCode>();
  readonly readFailures = new Map<string, PreparedAudioFailureCode>();
  readonly openThrows = new Map<string, Error>();
  readonly readThrows = new Map<string, Error>();
  /** Opens and reads wait for `release`. */
  manual = false;
  /** A waiting call finishes normally when its signal aborts, as a reader that cannot cancel does. */
  ignoreSignal = false;

  readonly source: PreparedAudioSource = {
    open: (fingerprint, options) => this.open(fingerprint, options?.signal),
  };

  release(index = 0): void {
    const [entry] = this.pending.splice(index, 1);
    if (entry === undefined) throw new Error('nothing is waiting');
    entry.release();
  }

  releaseAll(): void {
    while (this.pending.length > 0) this.release(0);
  }

  readsOf(fingerprint: string): [number, number][] {
    return this.reads
      .filter((call) => call.fingerprint === fingerprint)
      .map((call) => [call.start, call.frames]);
  }

  opensOf(fingerprint: string): number {
    return this.opens.filter((call) => call.fingerprint === fingerprint).length;
  }

  private gate(signal: AbortSignal | undefined, label: string): Promise<'released' | 'aborted'> {
    if (!this.ignoreSignal && signal?.aborted) return Promise.resolve('aborted');
    if (!this.manual) return Promise.resolve('released');
    return new Promise((resolve) => {
      const entry: Gated = { label, release: () => resolve('released') };
      this.pending.push(entry);
      if (this.ignoreSignal) return;
      signal?.addEventListener(
        'abort',
        () => {
          const at = this.pending.indexOf(entry);
          if (at >= 0) this.pending.splice(at, 1);
          resolve('aborted');
        },
        { once: true },
      );
    });
  }

  private async open(
    fingerprint: string,
    signal: AbortSignal | undefined,
  ): Promise<PreparedAudioResult<PreparedAudio>> {
    if (this.opens.length >= MAX_READS) throw new Error('runaway: too many opens');
    this.opens.push({ fingerprint, signal });
    const thrown = this.openThrows.get(fingerprint);
    if (thrown !== undefined) throw thrown;
    if ((await this.gate(signal, `open ${fingerprint}`)) === 'aborted') {
      return failure('aborted', 'open aborted');
    }
    const code = this.openFailures.get(fingerprint);
    if (code !== undefined) return failure(code, `open of ${fingerprint}: ${code}`);
    const record = { fingerprint, closeCalls: 0 };
    this.readers.push(record);
    return { ok: true, value: this.reader(record) };
  }

  private reader(record: { readonly fingerprint: string; closeCalls: number }): PreparedAudio {
    const { fingerprint } = record;
    return {
      sampleRate: 48_000,
      channels: 2,
      frames: HUGE,
      read: async (start, into, options) => {
        if (record.closeCalls > 0) throw new Error('The prepared audio is closed');
        // A feeder that loops without waiting would starve the test's own timers.
        if (this.reads.length >= MAX_READS) throw new Error('runaway: too many reads');
        this.reads.push({
          fingerprint,
          start,
          frames: into.length / 2,
          samples: into,
          signal: options?.signal,
        });
        const thrown = this.readThrows.get(fingerprint);
        if (thrown !== undefined) throw thrown;
        if ((await this.gate(options?.signal, `read ${fingerprint}`)) === 'aborted') {
          return failure('aborted', 'read aborted');
        }
        const code = this.readFailures.get(fingerprint);
        if (code !== undefined) return failure(code, `read of ${fingerprint}: ${code}`);
        for (let n = 0; n < into.length / 2; n++) {
          into[2 * n] = value(fingerprint, start + n, 0);
          into[2 * n + 1] = value(fingerprint, start + n, 1);
        }
        return { ok: true, value: into.length / 2 };
      },
      close: () => {
        record.closeCalls += 1;
      },
    };
  }
}

// ---------------------------------------------------------------------------------------------
// Fake ports, scope, and timer
// ---------------------------------------------------------------------------------------------

interface Sent {
  readonly message: Record<string, unknown>;
  readonly transfer: readonly unknown[];
  /** The byte lengths of the transferred buffers when they were posted. */
  readonly transferBytes: readonly number[];
  readonly samplesLength: number | undefined;
}

// A port end: a message posted on it is structured-cloned (its transfer list detached) into the
// peer's inbox, and reaches the peer's `onmessage` only when `deliver` is called.
class QueuePort {
  onmessage: ((event: { data: unknown }) => void) | null = null;
  peer: QueuePort | null = null;
  closeCalls = 0;
  readonly inbox: unknown[] = [];
  readonly sent: Sent[] = [];

  postMessage(message: unknown, options?: { readonly transfer?: Transferable[] }): void {
    const transfer = options?.transfer ?? [];
    const record = message as Record<string, unknown>;
    this.sent.push({
      message: record,
      transfer,
      transferBytes: transfer.map((entry) => (entry as ArrayBuffer).byteLength),
      samplesLength: record.samples instanceof Float32Array ? record.samples.length : undefined,
    });
    this.peer?.inbox.push(structuredClone(message, { transfer }));
  }

  close(): void {
    this.closeCalls += 1;
  }

  deliver(): boolean {
    if (this.inbox.length === 0) return false;
    const data = this.inbox.shift();
    this.onmessage?.({ data });
    return true;
  }

  ofType(type: string): Record<string, unknown>[] {
    return this.sent.filter(({ message }) => message.type === type).map(({ message }) => message);
  }
}

function portPair(): [QueuePort, QueuePort] {
  const first = new QueuePort();
  const second = new QueuePort();
  first.peer = second;
  second.peer = first;
  return [first, second];
}

function asPort(port: QueuePort): MessagePort {
  return port as unknown as MessagePort;
}

class FakeScope {
  readonly listeners: ((event: MessageEvent<unknown>) => void)[] = [];

  addEventListener(type: 'message', listener: (event: MessageEvent<unknown>) => void): void {
    expect(type).toBe('message');
    this.listeners.push(listener);
  }

  send(message: unknown): void {
    for (const listener of this.listeners) listener({ data: message } as MessageEvent<unknown>);
  }
}

class FakeTimer {
  readonly started: number[] = [];
  stops = 0;
  private readonly ticks: { readonly tick: () => void; live: boolean }[] = [];

  readonly every = (ms: number, tick: () => void): (() => void) => {
    this.started.push(ms);
    const entry = { tick, live: true };
    this.ticks.push(entry);
    return () => {
      this.stops += 1;
      entry.live = false;
    };
  };

  tick(): void {
    for (const entry of this.ticks) if (entry.live) entry.tick();
  }
}

function macrotask(): Promise<void> {
  return new Promise((resolve) => setImmediate(resolve));
}

// ---------------------------------------------------------------------------------------------
// The world: the feeder, its ports, and the processor's side of the ring
// ---------------------------------------------------------------------------------------------

interface WorldOptions {
  readonly transport?: MixTransport;
  readonly readAhead?: number;
  readonly lanes?: number;
  readonly manual?: boolean;
  readonly ignoreSignal?: boolean;
  readonly connect?: boolean;
}

interface World {
  readonly transport: MixTransport;
  readonly ring: MixRingOptions;
  readonly audio: FakeAudio;
  readonly timer: FakeTimer;
  readonly scope: FakeScope;
  readonly feederEnd: QueuePort;
  readonly processorEnd: QueuePort;
  readonly feederHost: QueuePort;
  readonly buffer: ArrayBuffer | SharedArrayBuffer;
  readonly reader: MixRingReader;
  readonly applier: MixRingWriter | null;
  /** The host's messages to the feeder that have not been delivered yet. */
  readonly hostQueue: unknown[];
  /** Buffers the processor has received and not returned. */
  readonly unreturned: ArrayBuffer[];
  /** The byte length of every buffer the feeder allocated for blocks. */
  readonly allocated: number[];
  returnBuffers: boolean;
  epoch: number;
  epochStart: number;
  played: number;
  delivered: number;
}

function makeWorld(options: WorldOptions = {}): World {
  const transport = options.transport ?? 'shared';
  const ring: MixRingOptions = {
    readAhead: options.readAhead ?? READ_AHEAD,
    lanes: options.lanes ?? LANES,
  };
  const audio = new FakeAudio();
  audio.manual = options.manual ?? false;
  audio.ignoreSignal = options.ignoreSignal ?? false;
  const timer = new FakeTimer();
  const scope = new FakeScope();
  const allocated: number[] = [];
  startMixFeederWith(
    scope,
    { source: audio.source },
    {
      every: timer.every,
      allocate: (bytes) => {
        allocated.push(bytes);
        return new ArrayBuffer(bytes);
      },
    },
  );

  const [feederEnd, processorEnd] = portPair();
  const [feederHost] = portPair();
  const buffer = createMixRingBuffer(ring, transport === 'shared');
  const world: World = {
    transport,
    ring,
    audio,
    timer,
    scope,
    feederEnd,
    processorEnd,
    feederHost,
    buffer,
    reader: createMixRingReader(ring, buffer),
    applier: transport === 'port' ? createMixRingWriter(ring, buffer) : null,
    hostQueue: [],
    unreturned: [],
    allocated,
    returnBuffers: true,
    epoch: 0,
    epochStart: 0,
    played: 0,
    delivered: 0,
  };
  processorEnd.onmessage = (event) => handleFeederMessage(world, event.data);
  if (options.connect !== false) connect(world);
  return world;
}

function connectMessage(world: World): Record<string, unknown> {
  return {
    type: 'connect',
    port: asPort(world.feederEnd),
    host: asPort(world.feederHost),
    transport: world.transport,
    ring: world.ring,
    ...(world.transport === 'shared' ? { buffer: world.buffer } : {}),
  };
}

function connect(world: World): void {
  world.scope.send(connectMessage(world));
}

// What the real processor does with the feeder's messages, over the 'port' transport.
function handleFeederMessage(world: World, data: unknown): void {
  const message = data as Record<string, unknown>;
  if (world.applier === null) return;
  if (message.type === 'frames') {
    const block = message.block as MixRingBlock;
    const samples = message.samples as Float32Array;
    if (block.epoch === world.epoch) world.applier.apply(block, samples);
    const buffer = samples.buffer as ArrayBuffer;
    if (world.returnBuffers) {
      world.processorEnd.postMessage({ type: 'returned', buffer }, { transfer: [buffer] });
    } else {
      world.unreturned.push(buffer);
    }
  } else if (message.type === 'primed') {
    if (message.epoch === world.epoch) world.applier.markPrimed(message.epoch as number);
  }
}

function returnBuffers(world: World): void {
  for (const buffer of world.unreturned.splice(0)) {
    world.processorEnd.postMessage({ type: 'returned', buffer }, { transfer: [buffer] });
  }
}

// The processor seeks: a new epoch, the ring flushed, and a flushed message on its way to the feeder.
function seek(world: World, frame: number): void {
  world.epoch += 1;
  world.epochStart = frame;
  world.played = 0;
  world.reader.seek(world.epoch, frame);
  world.processorEnd.postMessage({ type: 'flushed', epoch: world.epoch, frame });
}

// The processor plays `frames` more frames; with 'port' it says so every few quanta.
function advance(world: World, frames: number): void {
  world.played += frames;
  world.reader.publishPosition(world.epochStart + world.played);
  if (world.transport === 'port') {
    world.processorEnd.postMessage({ type: 'position', epoch: world.epoch, played: world.played });
  }
}

function sendPlan(world: World, plan: MixPlan): void {
  world.scope.send({ type: 'plan', plan });
}

function activity(world: World): string {
  return [
    world.audio.opens.length,
    world.audio.reads.length,
    world.audio.pending.length,
    world.feederEnd.sent.length,
    world.processorEnd.sent.length,
    world.feederHost.sent.length,
    world.hostQueue.length,
    world.delivered,
  ].join('/');
}

function deliverAll(world: World): void {
  for (;;) {
    const moved = (world.feederEnd.deliver() ? 1 : 0) + (world.processorEnd.deliver() ? 1 : 0);
    if (moved === 0) return;
    world.delivered += moved;
  }
}

// Ticks the timer and delivers every message until nothing changes for three rounds.
async function settle(world: World): Promise<void> {
  let quiet = 0;
  while (quiet < 3) {
    const before = activity(world);
    await macrotask();
    deliverAll(world);
    world.timer.tick();
    await macrotask();
    quiet = activity(world) === before ? quiet + 1 : 0;
  }
}

// Settles, releasing everything the manual source holds, until it holds nothing.
async function settleReleasing(world: World): Promise<void> {
  for (let round = 0; round < 500; round++) {
    await settle(world);
    if (world.audio.pending.length === 0) return;
    world.audio.releaseAll();
  }
  throw new Error('the source never stopped waiting');
}

interface Held {
  readonly count: number;
  /** Source frames whose samples are not what the source computes (or not zero, with `zeros`). */
  readonly wrong: number[];
}

// The contiguous source frames of `fingerprint` the ring holds from `start`, checked sample by sample.
function heldFrom(reader: MixRingReader, fingerprint: string, start: number, zeros = false): Held {
  const block = 4096;
  const into = new Float32Array(block * 2);
  const wrong: number[] = [];
  let count = 0;
  for (;;) {
    const got = reader.pull(fingerprint, start + count, block, into);
    for (let n = 0; n < got; n++) {
      const frame = start + count + n;
      const left = zeros ? 0 : value(fingerprint, frame, 0);
      const right = zeros ? 0 : value(fingerprint, frame, 1);
      if (!Object.is(into[n * 2], left) || !Object.is(into[n * 2 + 1], right)) wrong.push(frame);
    }
    count += got;
    if (got < block) return { count, wrong };
  }
}

function held(world: World, fingerprint: string, start: number, zeros = false): Held {
  return heldFrom(world.reader, fingerprint, start, zeros);
}

// The first index at which two byte arrays differ, or -1; a failing `toEqual` on megabytes would take minutes to print.
function firstDifference(a: Uint8Array, b: Uint8Array): number {
  if (a.length !== b.length) return Math.min(a.length, b.length);
  return a.findIndex((byte, index) => byte !== b[index]);
}

function laneVersions(world: World): number[] {
  const layout = mixRingLayout(world.ring);
  const ints = new Int32Array(world.buffer);
  return Array.from(
    { length: layout.lanes },
    (_, lane) => ints[laneHeaderOffset(layout, lane) / 4]!,
  );
}

function hostMessages(world: World, type: string): Record<string, unknown>[] {
  return world.feederHost.ofType(type);
}

function frameMessages(world: World): Record<string, unknown>[] {
  return world.feederEnd.ofType('frames');
}

// SK3 and FW2 restated: [from, from + readAhead) is written first, then chunks while the write
// frontier is below the play position plus the read-ahead.
function expectedFrontier(from: number, played: number, readAhead: number): number {
  const chunk = Math.floor(readAhead / 2);
  let frontier = from + readAhead;
  while (frontier < from + played + readAhead) frontier += chunk;
  return frontier;
}

afterEach(() => {
  vi.useRealTimers();
});

// ---------------------------------------------------------------------------------------------
// FW1: the connect message
// ---------------------------------------------------------------------------------------------

describe('FW1: connect', () => {
  it('does nothing before the connect message: no timer, no read, no report', async () => {
    const world = makeWorld({ connect: false });

    sendPlan(world, planOf(LONG_A));
    world.scope.send({ type: 'reopen', fingerprint: 'fp-a' });
    world.scope.send({ type: 'something else' });
    world.scope.send(null);
    await settle(world);

    expect(world.timer.started).toEqual([]);
    expect(world.audio.opens).toEqual([]);
    expect(world.feederHost.sent).toEqual([]);
    expect(world.feederEnd.onmessage).toBeNull();
  });

  it('on connect starts one timer of 10 ms and listens on the processor port, reading nothing until a flushed message', async () => {
    const world = makeWorld();

    sendPlan(world, planOf(LONG_A));
    await settle(world);

    expect(MIX_FEEDER_CHECK_MS).toBe(10);
    expect(world.timer.started).toEqual([MIX_FEEDER_CHECK_MS]);
    expect(world.feederEnd.onmessage).toBeTypeOf('function');
    expect(world.audio.opens).toEqual([]);
    expect(world.audio.reads).toEqual([]);
  });

  it('refuses a second connect: no second timer, the first port keeps its listener, the second is never touched', async () => {
    const world = makeWorld();
    const [otherFeederEnd] = portPair();
    const [otherHost] = portPair();

    world.scope.send({
      type: 'connect',
      port: asPort(otherFeederEnd),
      host: asPort(otherHost),
      transport: 'port',
      ring: { readAhead: 4_800, lanes: 2 },
    });
    sendPlan(world, planOf(LONG_A));
    seek(world, 0);
    await settle(world);

    expect(world.timer.started).toEqual([MIX_FEEDER_CHECK_MS]);
    expect(otherFeederEnd.onmessage).toBeNull();
    expect(otherFeederEnd.sent).toEqual([]);
    expect(otherHost.sent).toEqual([]);
    expect(world.feederHost.sent).toEqual([]);
    expect(held(world, 'fp-a', 0).count).toBe(24_000);
  });

  it.each([
    ['an unknown transport', { transport: 'udp' }, /TypeError.*transport/],
    ['the shared transport without a buffer', { transport: 'shared' }, /TypeError.*buffer/],
    [
      'a ring buffer of the wrong size',
      { transport: 'shared', buffer: new SharedArrayBuffer(64) },
      /RangeError.*bytes/,
    ],
    ['ring options out of range', { ring: { readAhead: 0, lanes: 4 } }, /RangeError.*readAhead/],
    ['ring options with no lanes', { ring: { readAhead: 4_800, lanes: 0 } }, /RangeError.*lanes/],
  ])(
    'reports a connect with %s as failed, once, and starts nothing',
    async (_label, change, text) => {
      const world = makeWorld({ connect: false });

      world.scope.send({ ...connectMessage(world), buffer: undefined, ...change });
      sendPlan(world, planOf(LONG_A));
      world.scope.send({ ...connectMessage(world), transport: 'udp' });
      await settle(world);

      expect(world.feederHost.sent).toHaveLength(1);
      expect(world.feederHost.sent[0]!.message.type).toBe('failed');
      expect(world.feederHost.sent[0]!.message.message).toMatch(text);
      expect(world.timer.started).toEqual([]);
      expect(world.feederEnd.onmessage).toBeNull();
    },
  );
});

// ---------------------------------------------------------------------------------------------
// SK3: priming, FW2: the read-ahead
// ---------------------------------------------------------------------------------------------

describe.each(TRANSPORTS)('SK3 and FW2 over the %s transport', (transport) => {
  it('primes the whole read-ahead [48 000, 72 000) of the new epoch in two fills of 12 000 and reads no further until the play position moves', async () => {
    const world = makeWorld({ transport });
    sendPlan(world, planOf(LONG_A));

    seek(world, 48_000);
    await settle(world);

    expect(world.audio.readsOf('fp-a')).toEqual([
      [48_000, 12_000],
      [60_000, 12_000],
    ]);
    expect(expectedFrontier(48_000, 0, READ_AHEAD)).toBe(72_000);
    expect(held(world, 'fp-a', 48_000)).toEqual({ count: 24_000, wrong: [] });
    expect(world.reader.isPrimed()).toBe(true);
    expect(world.audio.opensOf('fp-a')).toBe(1);
    expect(hostMessages(world, 'issues')).toEqual([]);
    // TR2: with 'shared' the feeder writes in place and posts nothing to the processor.
    expect(world.feederEnd.sent.map(({ message }) => message.type)).toEqual(
      transport === 'shared' ? [] : ['frames', 'frames', 'primed'],
    );
    for (let i = 0; i < 5; i++) await settle(world);
    expect(world.audio.reads).toHaveLength(2);
  });

  it('starts the first refill as soon as the play position moves, with the whole read-ahead already written', async () => {
    const world = makeWorld({ transport });
    sendPlan(world, planOf(LONG_A));
    seek(world, 48_000);
    await settle(world);

    advance(world, 1);
    await settle(world);

    expect(expectedFrontier(48_000, 1, READ_AHEAD)).toBe(84_000);
    expect(world.audio.readsOf('fp-a').slice(2)).toEqual([[72_000, 12_000]]);
    expect(held(world, 'fp-a', 48_001)).toEqual({ count: 84_000 - 48_001, wrong: [] });
  });

  it('announces the epoch primed only once the last fill of the read-ahead has landed', async () => {
    const world = makeWorld({ transport, manual: true });
    sendPlan(world, planOf(LONG_A));
    seek(world, 0);
    await settle(world);
    world.audio.release();
    await settle(world);
    expect(world.audio.reads).toHaveLength(1);
    world.audio.release();
    await settle(world);

    expect(world.audio.reads).toHaveLength(2);
    expect(held(world, 'fp-a', 0)).toEqual({ count: 12_000, wrong: [] });
    expect(world.reader.isPrimed()).toBe(false);
    expect(world.feederEnd.ofType('primed')).toEqual([]);

    world.audio.release();
    await settle(world);

    expect(held(world, 'fp-a', 0)).toEqual({ count: 24_000, wrong: [] });
    expect(world.reader.isPrimed()).toBe(true);
    expect(world.feederEnd.ofType('primed')).toEqual(
      transport === 'shared' ? [] : [{ type: 'primed', epoch: 1 }],
    );
  });

  it('primes an odd read-ahead of 4 801 in fills of 2 400, 2 400, and 1, and announces it after the last', async () => {
    const world = makeWorld({ transport, readAhead: 4_801, lanes: 2, manual: true });
    sendPlan(world, planOf(LONG_A));
    seek(world, 0);
    await settle(world);
    world.audio.release();
    await settle(world);
    world.audio.release();
    await settle(world);
    world.audio.release();
    await settle(world);
    expect(world.audio.readsOf('fp-a')).toEqual([
      [0, 2_400],
      [2_400, 2_400],
      [4_800, 1],
    ]);
    expect(world.reader.isPrimed()).toBe(false);

    world.audio.release();
    await settle(world);

    expect(world.reader.isPrimed()).toBe(true);
    expect(held(world, 'fp-a', 0)).toEqual({ count: 4_801, wrong: [] });
  });

  it('writes nothing of a new epoch before the processor says it flushed, and primes only after', async () => {
    const world = makeWorld({ transport });
    sendPlan(world, planOf(LONG_A));

    seek(world, 12_000);

    expect(world.feederEnd.inbox).toHaveLength(1);
    expect(world.audio.opens).toEqual([]);
    expect(held(world, 'fp-a', 12_000).count).toBe(0);
    expect(world.reader.isPrimed()).toBe(false);
    await settle(world);
    expect(held(world, 'fp-a', 12_000).count).toBe(24_000);
    expect(world.reader.isPrimed()).toBe(true);
  });

  it('keeps a plan that arrives before the connect message, and one that arrives after the flush primes only then', async () => {
    const early = makeWorld({ transport, connect: false });
    sendPlan(early, planOf(LONG_A));
    connect(early);
    seek(early, 0);
    await settle(early);
    expect(held(early, 'fp-a', 0).count).toBe(24_000);

    const late = makeWorld({ transport });
    seek(late, 0);
    await settle(late);
    expect(late.audio.opens).toEqual([]);
    expect(late.reader.isPrimed()).toBe(false);
    sendPlan(late, planOf(LONG_A));
    await settle(late);
    expect(held(late, 'fp-a', 0).count).toBe(24_000);
    expect(late.reader.isPrimed()).toBe(true);
  });

  it('primes a plan with no audio, and a seek past its last segment, with nothing read or written', async () => {
    const empty = makeWorld({ transport });
    sendPlan(empty, { audio: [] });
    seek(empty, 0);
    await settle(empty);
    expect(empty.reader.isPrimed()).toBe(true);
    expect(empty.audio.opens).toEqual([]);
    expect(laneVersions(empty)).toEqual([0, 0, 0, 0]);

    const past = makeWorld({ transport });
    sendPlan(past, planOf({ fingerprint: 'fp-a', from: 0, to: 24_000, src: 0 }));
    seek(past, 100_000);
    await settle(past);
    expect(past.reader.isPrimed()).toBe(true);
    expect(past.audio.reads).toEqual([]);
    expect(laneVersions(past)).toEqual([0, 0, 0, 0]);
  });

  it('keeps one reader across fills and a seek: a fingerprint is opened once', async () => {
    const world = makeWorld({ transport });
    sendPlan(world, planOf(LONG_A));

    seek(world, 0);
    await settle(world);
    seek(world, 60_000);
    await settle(world);
    advance(world, 30_000);
    await settle(world);

    expect(world.audio.opensOf('fp-a')).toBe(1);
    expect(world.audio.readers.map((reader) => reader.closeCalls)).toEqual([0]);
  });

  it('reads on as the play position advances, and not while it stands still (FW2)', async () => {
    const world = makeWorld({ transport });
    sendPlan(world, planOf(LONG_A));
    seek(world, 0);

    await settle(world);
    expect(world.audio.readsOf('fp-a')).toEqual([
      [0, 12_000],
      [12_000, 12_000],
    ]);
    for (let i = 0; i < 5; i++) await settle(world);
    expect(world.audio.reads).toHaveLength(2);

    advance(world, 20_000);
    await settle(world);
    expect(expectedFrontier(0, 20_000, READ_AHEAD)).toBe(48_000);
    expect(world.audio.readsOf('fp-a').slice(2)).toEqual([
      [24_000, 12_000],
      [36_000, 12_000],
    ]);
    expect(held(world, 'fp-a', 20_000)).toEqual({ count: 48_000 - 20_000, wrong: [] });
  });

  it('jumps to the play position when the playhead has passed the write frontier, and writes nothing in between', async () => {
    const world = makeWorld({ transport });
    sendPlan(world, planOf(LONG_A));
    seek(world, 0);
    await settle(world);
    expect(laneVersions(world)[0]).toBe(2);

    advance(world, 80_000);
    await settle(world);

    expect(world.audio.readsOf('fp-a').slice(2)).toEqual([
      [80_000, 12_000],
      [92_000, 12_000],
    ]);
    expect(held(world, 'fp-a', 80_000)).toEqual({ count: 24_000, wrong: [] });
    expect(held(world, 'fp-a', 50_000).count).toBe(0);
    expect(laneVersions(world)[0]).toBe(4);
  });

  it('keeps every read and every buffer within the read-ahead, however many segments overlap', async () => {
    const world = makeWorld({ transport });
    sendPlan(
      world,
      planOf(
        { fingerprint: 'fp-a', from: 0, to: 240_000, src: 0 },
        { fingerprint: 'fp-b', from: 0, to: 240_000, src: 6_000 },
        { fingerprint: 'fp-c', from: 0, to: 240_000, src: 12_000 },
      ),
    );
    seek(world, 0);
    await settle(world);
    advance(world, 40_000);
    await settle(world);

    expect(world.audio.reads.length).toBeGreaterThan(6);
    expect(world.audio.reads.every((call) => call.frames <= READ_AHEAD)).toBe(true);
    const buffers = new Set(world.audio.reads.map((call) => call.samples.buffer));
    expect(buffers.size).toBeLessThanOrEqual(3);
    for (const buffer of buffers) {
      expect(buffer.byteLength).toBeLessThanOrEqual(
        READ_AHEAD * 2 * Float32Array.BYTES_PER_ELEMENT,
      );
    }
  });

  it('primes the whole read-ahead when it is 4 800, in fills of 2 400, and reads no further', async () => {
    const world = makeWorld({ transport, readAhead: 4_800, lanes: 2 });
    sendPlan(world, planOf(LONG_A));

    seek(world, 0);
    await settle(world);

    expect(world.audio.readsOf('fp-a')).toEqual([
      [0, 2_400],
      [2_400, 2_400],
    ]);
    expect(held(world, 'fp-a', 0)).toEqual({ count: 4_800, wrong: [] });
    expect(world.reader.isPrimed()).toBe(true);
  });

  it('reads at most half the read-ahead in one fill when the read-ahead is 4 800, chunks of 2 400', async () => {
    const world = makeWorld({ transport, readAhead: 4_800, lanes: 2 });
    sendPlan(world, planOf(LONG_A));
    seek(world, 0);
    await settle(world);

    advance(world, 3_000);
    await settle(world);

    expect(expectedFrontier(0, 3_000, 4_800)).toBe(9_600);
    expect(world.audio.readsOf('fp-a')).toEqual([
      [0, 2_400],
      [2_400, 2_400],
      [4_800, 2_400],
      [7_200, 2_400],
    ]);
  });
});

describe('TR3: the port transport reads the play position from messages', () => {
  it('reads on when a position message arrives and ignores one from another epoch or with a bad count', async () => {
    const world = makeWorld({ transport: 'port' });
    sendPlan(world, planOf(LONG_A));
    seek(world, 0);
    await settle(world);
    expect(world.audio.reads).toHaveLength(2);

    world.feederEnd.onmessage?.({ data: { type: 'position', epoch: 99, played: 200_000 } });
    world.feederEnd.onmessage?.({ data: { type: 'position', epoch: 0, played: 200_000 } });
    for (const played of [Number.NaN, -5, 1.5, 2 ** 60]) {
      world.feederEnd.onmessage?.({ data: { type: 'position', epoch: 1, played } });
    }
    await settle(world);
    expect(world.audio.reads).toHaveLength(2);

    world.feederEnd.onmessage?.({ data: { type: 'position', epoch: 1, played: 20_000 } });
    await settle(world);
    expect(world.audio.readsOf('fp-a').slice(2)).toEqual([
      [24_000, 12_000],
      [36_000, 12_000],
    ]);
  });

  it('does not take a position message with the shared transport: it reads the ring', async () => {
    const world = makeWorld({ transport: 'shared' });
    sendPlan(world, planOf(LONG_A));
    seek(world, 0);
    await settle(world);

    world.feederEnd.onmessage?.({ data: { type: 'position', epoch: 1, played: 20_000 } });
    await settle(world);

    expect(world.audio.reads).toHaveLength(2);
  });

  it('FW2: a position message starts the refill with no timer tick, and a returned buffer starts the one that waited for it', async () => {
    const world = makeWorld({ transport: 'port', lanes: 1 });
    sendPlan(world, planOf(LONG_A));
    seek(world, 0);
    await settle(world);
    expect(world.audio.reads).toHaveLength(2);

    // The feeder's own timer never ticks here: only the delivered messages can wake it.
    const wakeByMessages = async (): Promise<void> => {
      for (let i = 0; i < 8; i++) {
        await macrotask();
        world.feederEnd.deliver();
      }
    };
    world.processorEnd.postMessage({ type: 'position', epoch: 1, played: 1 });
    await wakeByMessages();
    expect(world.audio.readsOf('fp-a').slice(2)).toEqual([[24_000, 12_000]]);

    world.returnBuffers = false;
    world.processorEnd.postMessage({ type: 'position', epoch: 1, played: 30_000 });
    await wakeByMessages();
    expect(world.audio.readsOf('fp-a').slice(3)).toEqual([[36_000, 12_000]]);
    while (world.processorEnd.deliver()) world.delivered += 1;
    expect(world.unreturned).toHaveLength(2);

    returnBuffers(world);
    await wakeByMessages();
    expect(world.audio.readsOf('fp-a').slice(4)).toEqual([[48_000, 12_000]]);
  });

  it('FW2: with the shared transport a moved play position waits for the timer', async () => {
    const world = makeWorld({ transport: 'shared' });
    sendPlan(world, planOf(LONG_A));
    seek(world, 0);
    await settle(world);

    advance(world, 20_000);
    for (let i = 0; i < 8; i++) await macrotask();
    expect(world.audio.reads).toHaveLength(2);

    world.timer.tick();
    for (let i = 0; i < 8; i++) await macrotask();
    expect(world.audio.reads.length).toBeGreaterThan(2);
  });
});

// ---------------------------------------------------------------------------------------------
// FW5, SK3, SK5: seeks
// ---------------------------------------------------------------------------------------------

describe.each(TRANSPORTS)('FW5, SK3, and SK5 over the %s transport', (transport) => {
  it('aborts the fill in flight at a seek, writes nothing of the new epoch before flushed, and nothing of the old one at all', async () => {
    const world = makeWorld({ transport, manual: true });
    sendPlan(world, planOf(LONG_A));
    seek(world, 0);
    await settle(world);
    world.audio.release();
    await settle(world);
    expect(world.audio.reads).toHaveLength(1);
    const inFlight = world.audio.reads[0]!;
    expect(inFlight.signal?.aborted).toBe(false);

    seek(world, 100_000);
    expect(world.audio.reads).toHaveLength(1);
    expect(inFlight.signal?.aborted).toBe(false);
    expect(held(world, 'fp-a', 100_000).count).toBe(0);
    await settle(world);

    expect(inFlight.signal?.aborted).toBe(true);
    expect(world.audio.readsOf('fp-a')[1]).toEqual([100_000, 12_000]);
    await settleReleasing(world);
    expect(held(world, 'fp-a', 0).count).toBe(0);
    expect(held(world, 'fp-a', 100_000)).toEqual({ count: 24_000, wrong: [] });
    expect(world.reader.isPrimed()).toBe(true);
    expect(world.feederHost.sent).toEqual([]);
  });

  it('waits for a read that ignores the abort before it starts the new epoch, and drops what that read returns', async () => {
    const world = makeWorld({ transport, manual: true, ignoreSignal: true });
    sendPlan(world, planOf(LONG_A));
    seek(world, 0);
    await settle(world);
    world.audio.release();
    await settle(world);
    expect(world.audio.reads).toHaveLength(1);

    seek(world, 100_000);
    await settle(world);
    expect(world.audio.reads).toHaveLength(1);
    expect(world.audio.pending).toHaveLength(1);

    world.audio.release();
    await settleReleasing(world);

    expect(world.audio.readsOf('fp-a')[1]).toEqual([100_000, 12_000]);
    expect(held(world, 'fp-a', 0).count).toBe(0);
    expect(held(world, 'fp-a', 100_000)).toEqual({ count: 24_000, wrong: [] });
    expect(world.feederHost.sent).toEqual([]);
  });

  it('ignores a flushed message of an earlier or the same epoch', async () => {
    const world = makeWorld({ transport });
    sendPlan(world, planOf(LONG_A));
    seek(world, 0);
    await settle(world);
    seek(world, 100_000);
    await settle(world);
    const reads = world.audio.reads.length;
    const versions = laneVersions(world);

    for (const epoch of [1, 2]) {
      world.feederEnd.onmessage?.({ data: { type: 'flushed', epoch, frame: 0 } });
    }
    await settle(world);

    expect(world.audio.reads).toHaveLength(reads);
    expect(laneVersions(world)).toEqual(versions);
    expect(held(world, 'fp-a', 100_000).count).toBe(24_000);
  });

  it('SK5: a seek before the first epoch is primed drops the older epoch, and only the newer one is primed', async () => {
    const world = makeWorld({ transport, manual: true });
    sendPlan(world, planOf(LONG_A));
    seek(world, 0);
    seek(world, 50_000);
    await settleReleasing(world);

    expect(world.audio.readsOf('fp-a')[0]).toEqual([50_000, 12_000]);
    expect(held(world, 'fp-a', 0).count).toBe(0);
    expect(held(world, 'fp-a', 50_000)).toEqual({ count: 24_000, wrong: [] });
    expect(world.reader.isPrimed()).toBe(true);
    if (transport === 'port') {
      expect(world.feederEnd.ofType('primed')).toEqual([{ type: 'primed', epoch: 2 }]);
    }
  });

  it('restarts the write frontier at each seek: the second epoch reads from its own first frame', async () => {
    const world = makeWorld({ transport });
    sendPlan(world, planOf(LONG_A));
    seek(world, 20_000);
    await settle(world);
    advance(world, 50_000);
    await settle(world);

    seek(world, 5_000);
    await settle(world);

    expect(world.audio.readsOf('fp-a').slice(-2)).toEqual([
      [5_000, 12_000],
      [17_000, 12_000],
    ]);
    expect(held(world, 'fp-a', 5_000)).toEqual({ count: 24_000, wrong: [] });
    expect(world.reader.isPrimed()).toBe(true);
  });
});

// ---------------------------------------------------------------------------------------------
// PL1, PL2: plan changes
// ---------------------------------------------------------------------------------------------

describe.each(TRANSPORTS)('PL2 over the %s transport', (transport) => {
  const A: SegmentSpec = { fingerprint: 'fp-a', from: 0, to: 240_000, src: 0 };
  const B: SegmentSpec = { fingerprint: 'fp-b', from: 0, to: 240_000, src: 12_000 };

  it('keeps every run when an edit changes only gains: no lane is reassigned and nothing is lost', async () => {
    const world = makeWorld({ transport });
    sendPlan(world, planOf(A, B));
    seek(world, 0);
    await settle(world);
    expect(laneVersions(world)).toEqual([2, 2, 0, 0]);

    sendPlan(world, planOf({ ...A, level: 0.5 }, { ...B, level: 0.25 }));
    await settle(world);

    expect(laneVersions(world)).toEqual([2, 2, 0, 0]);
    expect(held(world, 'fp-a', 0)).toEqual({ count: 24_000, wrong: [] });
    expect(held(world, 'fp-b', 12_000)).toEqual({ count: 24_000, wrong: [] });
    expect(world.feederHost.sent).toEqual([]);
  });

  it('frees only the run whose source frames changed and refills it from the play position', async () => {
    const world = makeWorld({ transport });
    sendPlan(world, planOf(A, B));
    seek(world, 0);
    await settle(world);
    advance(world, 5_000);
    await settle(world);
    expect(held(world, 'fp-b', 12_000 + 5_000).count).toBeGreaterThan(0);

    sendPlan(world, planOf(A, { ...B, src: 30_000 }));
    await settle(world);

    expect(laneVersions(world)).toEqual([2, 4, 0, 0]);
    expect(held(world, 'fp-a', 5_000).wrong).toEqual([]);
    expect(held(world, 'fp-a', 5_000).count).toBeGreaterThan(24_000);
    // The new run starts at the play position (output frame 5 000, source frame 35 000) and holds the read-ahead.
    expect(held(world, 'fp-b', 35_000)).toEqual({ count: 24_000, wrong: [] });
    expect(held(world, 'fp-b', 17_000).count).toBe(0);
  });

  it('keeps a run whose segment is extended at the same shift and goes on writing it', async () => {
    const world = makeWorld({ transport });
    sendPlan(world, planOf({ fingerprint: 'fp-a', from: 0, to: 18_000, src: 0 }));
    seek(world, 0);
    await settle(world);
    expect(held(world, 'fp-a', 0).count).toBe(18_000);

    sendPlan(world, planOf({ fingerprint: 'fp-a', from: 0, to: 60_000, src: 0 }));
    advance(world, 10_000);
    await settle(world);

    expect(laneVersions(world)).toEqual([2, 0, 0, 0]);
    expect(held(world, 'fp-a', 10_000)).toEqual({ count: 36_000 - 10_000, wrong: [] });
  });

  it('aborts a fill in flight when the plan changes and never writes what it read for the old plan', async () => {
    const world = makeWorld({ transport, manual: true });
    sendPlan(world, planOf(A));
    seek(world, 0);
    await settle(world);
    world.audio.release();
    await settle(world);
    const inFlight = world.audio.reads[0]!;
    expect(inFlight.fingerprint).toBe('fp-a');

    sendPlan(world, planOf({ ...B, src: 0 }));
    await settle(world);
    expect(inFlight.signal?.aborted).toBe(true);
    await settleReleasing(world);

    expect(laneVersions(world)).toEqual([2, 0, 0, 0]);
    expect(held(world, 'fp-a', 0).count).toBe(0);
    expect(held(world, 'fp-b', 0)).toEqual({ count: 24_000, wrong: [] });
    expect(world.audio.readers.find((reader) => reader.fingerprint === 'fp-a')?.closeCalls).toBe(1);
  });

  it('fails the feeder, once, for a plan message that holds no audio array', async () => {
    const world = makeWorld({ transport });
    sendPlan(world, planOf(A));
    seek(world, 0);
    await settle(world);

    world.scope.send({ type: 'plan', plan: { audio: 'no' } });
    world.scope.send({ type: 'plan', plan: null });
    await settle(world);

    expect(hostMessages(world, 'failed')).toHaveLength(1);
    expect(hostMessages(world, 'failed')[0]!.message).toMatch(/TypeError.*audio array/);
    expect(world.timer.stops).toBe(1);
  });

  it('never reads or writes a segment at a speed other than 1', async () => {
    const world = makeWorld({ transport });
    sendPlan(
      world,
      planOf(
        { fingerprint: 'fp-fast', from: 0, to: 24_000, src: 0, speed: 2 },
        { fingerprint: 'fp-slow', from: 0, to: 24_000, src: 0, speed: 0.5 },
        { fingerprint: 'fp-b', from: 0, to: 240_000, src: 0 },
      ),
    );

    seek(world, 0);
    await settle(world);

    expect(world.audio.opens.map((call) => call.fingerprint)).toEqual(['fp-b']);
    expect(laneVersions(world)).toEqual([2, 0, 0, 0]);
    expect(held(world, 'fp-fast', 0).count).toBe(0);
    expect(hostMessages(world, 'lanes')).toEqual([]);
  });
});

// ---------------------------------------------------------------------------------------------
// FW3: runs and lanes
// ---------------------------------------------------------------------------------------------

describe.each(TRANSPORTS)('FW3 over the %s transport', (transport) => {
  it('gives segments of one fingerprint and shift that touch one lane, and any other segment its own, in plan order', async () => {
    const world = makeWorld({ transport });
    sendPlan(
      world,
      planOf(
        { fingerprint: 'fp-a', from: 0, to: 24_000, src: 0 },
        { fingerprint: 'fp-a', from: 24_000, to: 48_000, src: 24_000 },
        { fingerprint: 'fp-a', from: 0, to: 48_000, src: 6_000 },
        { fingerprint: 'fp-b', from: 0, to: 48_000, src: 0 },
      ),
    );

    seek(world, 0);
    await settle(world);

    expect(laneVersions(world)).toEqual([2, 2, 2, 0]);
    // The shift-0 run holds [0, 24 000) and the shift-6 000 run [6 000, 30 000): a pull from 0 goes on from one into the other.
    expect(held(world, 'fp-a', 0)).toEqual({ count: 30_000, wrong: [] });
    expect(held(world, 'fp-a', 6_000)).toEqual({ count: 24_000, wrong: [] });
    expect(held(world, 'fp-b', 0)).toEqual({ count: 24_000, wrong: [] });
    expect(hostMessages(world, 'lanes')).toEqual([]);
  });

  it('gives segments of one fingerprint and shift that do not touch a lane each', async () => {
    const world = makeWorld({ transport });
    sendPlan(
      world,
      planOf(
        { fingerprint: 'fp-a', from: 0, to: 12_000, src: 0 },
        { fingerprint: 'fp-a', from: 18_000, to: 30_000, src: 18_000 },
      ),
    );

    seek(world, 0);
    await settle(world);

    expect(laneVersions(world)).toEqual([2, 2, 0, 0]);
    expect(held(world, 'fp-a', 0).count).toBe(12_000);
    expect(held(world, 'fp-a', 18_000).count).toBe(6_000);
  });

  it('merges two runs that a later segment joins into one', async () => {
    const world = makeWorld({ transport });
    sendPlan(
      world,
      planOf(
        { fingerprint: 'fp-a', from: 0, to: 12_000, src: 0 },
        { fingerprint: 'fp-a', from: 24_000, to: 36_000, src: 24_000 },
        { fingerprint: 'fp-a', from: 12_000, to: 24_000, src: 12_000 },
      ),
    );

    seek(world, 0);
    await settle(world);
    advance(world, 12_000);
    await settle(world);

    expect(laneVersions(world)).toEqual([2, 0, 0, 0]);
    expect(held(world, 'fp-a', 12_000)).toEqual({ count: 24_000, wrong: [] });
  });

  it('counts a run with no free lane once, writes it silently, gives it the first lane that frees, and goes on', async () => {
    const world = makeWorld({ transport, lanes: 2 });
    sendPlan(
      world,
      planOf(
        { fingerprint: 'fp-a', from: 0, to: 18_000, src: 0 },
        { fingerprint: 'fp-b', from: 0, to: 102_000, src: 0 },
        { fingerprint: 'fp-c', from: 0, to: 102_000, src: 0 },
      ),
    );

    seek(world, 0);
    await settle(world);
    for (let i = 0; i < 4; i++) await settle(world);

    expect(hostMessages(world, 'lanes')).toEqual([{ type: 'lanes', exhausted: 1 }]);
    expect(held(world, 'fp-a', 0)).toEqual({ count: 18_000, wrong: [] });
    expect(held(world, 'fp-b', 0)).toEqual({ count: 24_000, wrong: [] });
    expect(held(world, 'fp-c', 0).count).toBe(0);

    advance(world, 18_000);
    await settle(world);

    expect(hostMessages(world, 'lanes')).toEqual([{ type: 'lanes', exhausted: 1 }]);
    expect(held(world, 'fp-c', 24_000)).toEqual({ count: 48_000 - 24_000, wrong: [] });
    expect(held(world, 'fp-c', 0).count).toBe(0);
    expect(held(world, 'fp-b', 18_000)).toEqual({ count: 48_000 - 18_000, wrong: [] });
  });

  it('does not ask for a lane for a run that starts after the fill, so one lane serves runs in turn without a refusal', async () => {
    const world = makeWorld({ transport, lanes: 1 });
    sendPlan(
      world,
      planOf(
        { fingerprint: 'fp-a', from: 0, to: 12_000, src: 0 },
        { fingerprint: 'fp-b', from: 60_000, to: 120_000, src: 60_000 },
      ),
    );

    seek(world, 0);
    await settle(world);
    advance(world, 40_000);
    await settle(world);

    expect(hostMessages(world, 'lanes')).toEqual([]);
    expect(held(world, 'fp-b', 60_000)).toEqual({ count: 4_000, wrong: [] });
  });

  it('frees the lane of a run at the frame it ends and gives it to the next run in the same fill', async () => {
    const world = makeWorld({ transport, lanes: 1 });
    sendPlan(
      world,
      planOf(
        { fingerprint: 'fp-a', from: 0, to: 12_000, src: 0 },
        { fingerprint: 'fp-b', from: 12_000, to: 120_000, src: 12_000 },
      ),
    );

    seek(world, 0);
    await settle(world);
    expect(hostMessages(world, 'lanes')).toEqual([{ type: 'lanes', exhausted: 1 }]);
    expect(held(world, 'fp-b', 12_000).count).toBe(0);
    advance(world, 12_000);
    await settle(world);

    expect(held(world, 'fp-b', 24_000)).toEqual({ count: 12_000, wrong: [] });
    expect(hostMessages(world, 'lanes')).toEqual([{ type: 'lanes', exhausted: 1 }]);
  });

  it('counts the refusal again for the next epoch', async () => {
    const world = makeWorld({ transport, lanes: 1 });
    sendPlan(
      world,
      planOf(
        { fingerprint: 'fp-a', from: 0, to: 102_000, src: 0 },
        { fingerprint: 'fp-b', from: 0, to: 102_000, src: 0 },
      ),
    );

    seek(world, 0);
    await settle(world);
    seek(world, 12_000);
    await settle(world);

    expect(hostMessages(world, 'lanes')).toEqual([
      { type: 'lanes', exhausted: 1 },
      { type: 'lanes', exhausted: 2 },
    ]);
  });
});

// ---------------------------------------------------------------------------------------------
// FW4: issues and reopen
// ---------------------------------------------------------------------------------------------

describe.each(TRANSPORTS)('FW4 over the %s transport', (transport) => {
  const TWO = planOf(
    { fingerprint: 'fp-a', from: 0, to: 240_000, src: 0 },
    { fingerprint: 'fp-b', from: 0, to: 240_000, src: 0 },
  );

  it('reports an unprepared fingerprint once, writes silence for it, and does not open it again', async () => {
    const world = makeWorld({ transport });
    world.audio.openFailures.set('fp-b', 'not-prepared');
    sendPlan(world, TWO);

    seek(world, 0);
    await settle(world);
    seek(world, 50_000);
    await settle(world);
    advance(world, 20_000);
    await settle(world);

    expect(hostMessages(world, 'issues')).toEqual([
      {
        type: 'issues',
        issues: [
          {
            code: 'not-prepared',
            fingerprint: 'fp-b',
            message: 'open of fp-b: not-prepared',
          },
        ],
      },
    ]);
    expect(world.audio.opensOf('fp-b')).toBe(1);
    expect(expectedFrontier(50_000, 20_000, READ_AHEAD)).toBe(98_000);
    expect(held(world, 'fp-b', 70_000, true)).toEqual({ count: 98_000 - 70_000, wrong: [] });
    expect(held(world, 'fp-a', 70_000)).toEqual({ count: 98_000 - 70_000, wrong: [] });
    expect(world.reader.isPrimed()).toBe(true);
  });

  it('reports a failed read once, with its code, and writes silence for it', async () => {
    const world = makeWorld({ transport });
    world.audio.readFailures.set('fp-b', 'io-error');
    sendPlan(world, TWO);

    seek(world, 0);
    await settle(world);

    expect(hostMessages(world, 'issues')).toEqual([
      {
        type: 'issues',
        issues: [{ code: 'io-error', fingerprint: 'fp-b', message: 'read of fp-b: io-error' }],
      },
    ]);
    expect(held(world, 'fp-b', 0, true)).toEqual({ count: 24_000, wrong: [] });
    expect(held(world, 'fp-a', 0)).toEqual({ count: 24_000, wrong: [] });
  });

  it('forwards an issue a fill found before a seek aborted it', async () => {
    const world = makeWorld({ transport, manual: true });
    world.audio.openFailures.set('fp-b', 'not-prepared');
    sendPlan(
      world,
      planOf(
        { fingerprint: 'fp-b', from: 0, to: 240_000, src: 0 },
        { fingerprint: 'fp-a', from: 0, to: 240_000, src: 0 },
      ),
    );
    seek(world, 0);
    await settle(world);
    world.audio.release();
    await settle(world);
    expect(world.audio.opensOf('fp-a')).toBe(1);
    expect(hostMessages(world, 'issues')).toEqual([]);

    seek(world, 70_000);
    await settleReleasing(world);

    expect(hostMessages(world, 'issues')).toHaveLength(1);
    expect(hostMessages(world, 'issues')[0]!.issues).toEqual([
      { code: 'not-prepared', fingerprint: 'fp-b', message: 'open of fp-b: not-prepared' },
    ]);
    expect(held(world, 'fp-b', 70_000, true).count).toBe(24_000);
    expect(held(world, 'fp-a', 70_000)).toEqual({ count: 24_000, wrong: [] });
  });

  it('opens a reopened fingerprint again, rewrites its run from the play position with real samples, and keeps the others', async () => {
    const world = makeWorld({ transport });
    world.audio.openFailures.set('fp-b', 'not-prepared');
    sendPlan(world, TWO);
    seek(world, 0);
    await settle(world);
    advance(world, 6_000);
    await settle(world);
    expect(laneVersions(world)).toEqual([2, 2, 0, 0]);

    world.audio.openFailures.delete('fp-b');
    world.scope.send({ type: 'reopen', fingerprint: 'fp-b' });
    await settle(world);

    expect(world.audio.opensOf('fp-b')).toBe(2);
    expect(hostMessages(world, 'issues')).toHaveLength(1);
    expect(laneVersions(world)).toEqual([2, 4, 0, 0]);
    expect(held(world, 'fp-b', 6_000)).toEqual({ count: 24_000, wrong: [] });
    expect(held(world, 'fp-a', 6_000).wrong).toEqual([]);
    expect(held(world, 'fp-a', 6_000).count).toBeGreaterThan(24_000);
  });

  it('reports the failure again when a reopened fingerprint still fails', async () => {
    const world = makeWorld({ transport });
    world.audio.openFailures.set('fp-b', 'invalid');
    sendPlan(world, TWO);
    seek(world, 0);
    await settle(world);

    world.scope.send({ type: 'reopen', fingerprint: 'fp-b' });
    await settle(world);

    expect(hostMessages(world, 'issues').map((message) => message.issues)).toEqual([
      [{ code: 'invalid', fingerprint: 'fp-b', message: 'open of fp-b: invalid' }],
      [{ code: 'invalid', fingerprint: 'fp-b', message: 'open of fp-b: invalid' }],
    ]);
    expect(held(world, 'fp-b', 0, true).count).toBe(24_000);
  });

  it('leaves everything as it is for a fingerprint the plan does not use, and before the connect message', async () => {
    const before = makeWorld({ transport, connect: false });
    before.scope.send({ type: 'reopen', fingerprint: 'fp-a' });
    expect(before.feederHost.sent).toEqual([]);

    const world = makeWorld({ transport, manual: true });
    sendPlan(world, TWO);
    seek(world, 0);
    await settle(world);
    const inFlight = world.audio.pending.length;

    world.scope.send({ type: 'reopen', fingerprint: 'fp-unused' });
    await settle(world);

    expect(world.audio.pending).toHaveLength(inFlight);
    expect(world.audio.opens.every((call) => call.signal?.aborted === false)).toBe(true);
  });
});

// ---------------------------------------------------------------------------------------------
// FW6: failure
// ---------------------------------------------------------------------------------------------

describe.each(TRANSPORTS)('FW6 over the %s transport', (transport) => {
  it('posts one failed message when the source throws, stops, closes its readers, and leaves the processor port and the ring alone', async () => {
    const world = makeWorld({ transport });
    sendPlan(world, planOf(LONG_A, { fingerprint: 'fp-b', from: 0, to: 240_000, src: 0 }));
    seek(world, 0);
    await settle(world);
    const before = held(world, 'fp-a', 0);
    advance(world, 20_000);
    world.audio.readThrows.set('fp-b', new Error('disk gone'));

    await settle(world);

    expect(hostMessages(world, 'failed')).toEqual([
      { type: 'failed', message: 'Error: disk gone' },
    ]);
    expect(world.timer.stops).toBe(1);
    expect(world.audio.readers.map((reader) => reader.closeCalls)).toEqual([1, 1]);
    expect(world.feederEnd.closeCalls).toBe(0);
    expect(world.feederEnd.onmessage).toBeTypeOf('function');
    expect(before).toEqual({ count: 24_000, wrong: [] });
    expect(held(world, 'fp-a', 20_000)).toEqual({ count: 24_000 - 20_000, wrong: [] });
  });

  it('ignores every message after a failure: no read, no second report', async () => {
    const world = makeWorld({ transport });
    world.audio.openThrows.set('fp-a', new Error('first'));
    sendPlan(world, planOf(LONG_A));
    seek(world, 0);
    await settle(world);
    const opens = world.audio.opens.length;

    sendPlan(world, planOf(LONG_A));
    seek(world, 10_000);
    world.audio.openThrows.set('fp-a', new Error('second'));
    world.scope.send({ type: 'plan', plan: null });
    world.scope.send({ type: 'reopen', fingerprint: 'fp-a' });
    await settle(world);

    expect(hostMessages(world, 'failed')).toEqual([{ type: 'failed', message: 'Error: first' }]);
    expect(world.audio.opens).toHaveLength(opens);
    expect(world.timer.stops).toBe(1);
  });

  it('leaves the ring as it was when a plan or a reopen arrives after a failure', async () => {
    const world = makeWorld({ transport });
    sendPlan(world, planOf(LONG_A, { fingerprint: 'fp-b', from: 0, to: 240_000, src: 0 }));
    seek(world, 0);
    await settle(world);
    advance(world, 20_000);
    world.audio.readThrows.set('fp-b', new Error('disk gone'));
    await settle(world);
    expect(hostMessages(world, 'failed')).toHaveLength(1);
    const versions = laneVersions(world);
    const kept = held(world, 'fp-a', 20_000);
    expect(kept).toEqual({ count: 24_000 - 20_000, wrong: [] });

    sendPlan(world, planOf({ fingerprint: 'fp-c', from: 0, to: 240_000, src: 0 }));
    world.scope.send({ type: 'reopen', fingerprint: 'fp-a' });
    await settle(world);

    expect(laneVersions(world)).toEqual(versions);
    expect(held(world, 'fp-a', 20_000)).toEqual(kept);
    expect(held(world, 'fp-c', 0).count).toBe(0);
    expect(world.audio.opensOf('fp-c')).toBe(0);
  });

  it.each([
    [
      'a flushed message with an epoch that is not a number',
      { type: 'flushed', epoch: Number.NaN, frame: 0 },
      /RangeError.*epoch/,
    ],
    [
      'a flushed message with a negative frame',
      { type: 'flushed', epoch: 1, frame: -4 },
      /RangeError.*startFrame/,
    ],
  ])('fails on %s', async (_label, message, text) => {
    const world = makeWorld({ transport });
    sendPlan(world, planOf(LONG_A));

    world.feederEnd.onmessage?.({ data: message });
    await settle(world);

    expect(hostMessages(world, 'failed')).toHaveLength(1);
    expect(hostMessages(world, 'failed')[0]!.message).toMatch(text);
    expect(world.audio.opens).toEqual([]);
  });
});

// ---------------------------------------------------------------------------------------------
// close
// ---------------------------------------------------------------------------------------------

describe.each(TRANSPORTS)('close over the %s transport', (transport) => {
  it('closes every reader, aborts the read in flight, stops the timer, and lets go of both ports', async () => {
    const world = makeWorld({ transport, manual: true });
    sendPlan(world, planOf(LONG_A, { fingerprint: 'fp-b', from: 0, to: 240_000, src: 0 }));
    seek(world, 0);
    // The open and the read of fp-a, then the open of fp-b, leave the read of fp-b in flight.
    for (let step = 0; step < 3; step++) {
      await settle(world);
      world.audio.release();
    }
    await settle(world);
    expect(world.audio.readers).toHaveLength(2);
    const inFlight = world.audio.reads.at(-1)!;
    expect(inFlight.fingerprint).toBe('fp-b');
    expect(inFlight.signal?.aborted).toBe(false);

    world.scope.send({ type: 'close' });
    world.scope.send({ type: 'close' });

    expect(world.audio.readers.map((reader) => reader.closeCalls)).toEqual([1, 1]);
    expect(inFlight.signal?.aborted).toBe(true);
    expect(world.timer.stops).toBe(1);
    expect(world.feederEnd.closeCalls).toBe(1);
    expect(world.feederEnd.onmessage).toBeNull();
    expect(world.feederHost.closeCalls).toBe(1);
  });

  it('never lands a read that finished after the close, even one that ignores the abort', async () => {
    const world = makeWorld({ transport, manual: true, ignoreSignal: true });
    sendPlan(world, planOf(LONG_A));
    seek(world, 0);
    await settle(world);
    world.audio.release();
    await settle(world);
    expect(world.audio.pending).toHaveLength(1);
    const lanes = new Uint8Array(world.buffer).slice(16);
    const sent = world.feederEnd.sent.length;

    world.scope.send({ type: 'close' });
    world.audio.releaseAll();
    await settle(world);
    seek(world, 40_000);
    sendPlan(world, planOf(LONG_A));
    await settle(world);

    expect(firstDifference(new Uint8Array(world.buffer).slice(16), lanes)).toBe(-1);
    expect(laneVersions(world)).toEqual([0, 0, 0, 0]);
    expect(held(world, 'fp-a', 0).count).toBe(0);
    expect(world.feederEnd.sent).toHaveLength(sent);
    expect(world.audio.reads).toHaveLength(1);
    expect(hostMessages(world, 'failed')).toEqual([]);
  });

  it('closes the readers an idle feeder holds, and ignores messages after', async () => {
    const world = makeWorld({ transport });
    sendPlan(world, planOf(LONG_A));
    seek(world, 0);
    await settle(world);
    expect(world.audio.readers.map((reader) => reader.closeCalls)).toEqual([0]);

    world.scope.send({ type: 'close' });
    seek(world, 60_000);
    advance(world, 3_000);
    sendPlan(world, planOf(LONG_A));
    await settle(world);

    expect(world.audio.readers.map((reader) => reader.closeCalls)).toEqual([1]);
    expect(world.audio.reads).toHaveLength(2);
  });

  it('does nothing for a connect after a close', async () => {
    const world = makeWorld({ transport, connect: false });

    world.scope.send({ type: 'close' });
    connect(world);
    sendPlan(world, planOf(LONG_A));
    await settle(world);

    expect(world.timer.started).toEqual([]);
    expect(world.feederEnd.onmessage).toBeNull();
    expect(world.feederEnd.closeCalls).toBe(0);
  });
});

// ---------------------------------------------------------------------------------------------
// TR3: the port transport's messages
// ---------------------------------------------------------------------------------------------

describe('TR3: blocks over the port', () => {
  it('posts each block with its lane, epoch, fingerprint, first source frame, shift, and place in the run, its buffer transferred', async () => {
    const world = makeWorld({ transport: 'port' });
    sendPlan(world, planOf({ fingerprint: 'fp-a', from: 0, to: 240_000, src: 12_000 }));

    seek(world, 30_000);
    await settle(world);

    const blocks = frameMessages(world).map((message) => message.block);
    expect(blocks).toEqual([
      {
        lane: 0,
        epoch: 1,
        fingerprint: 'fp-a',
        first: 42_000,
        shift: 12_000,
        at: 0,
        frames: 12_000,
      },
      {
        lane: 0,
        epoch: 1,
        fingerprint: 'fp-a',
        first: 42_000,
        shift: 12_000,
        at: 12_000,
        frames: 12_000,
      },
    ]);
    for (const sent of world.feederEnd.sent.filter((entry) => entry.message.type === 'frames')) {
      const block = sent.message.block as MixRingBlock;
      expect(sent.transfer).toHaveLength(1);
      expect(sent.samplesLength).toBe(block.frames * 2);
    }
    expect(world.feederEnd.sent.map((entry) => entry.message.type)).toEqual([
      'frames',
      'frames',
      'primed',
    ]);
    expect(held(world, 'fp-a', 42_000)).toEqual({ count: 24_000, wrong: [] });
  });

  it('allocates at most two buffers per lane however many blocks it posts, each within the read-ahead', async () => {
    const world = makeWorld({ transport: 'port' });
    sendPlan(world, planOf(LONG_A));
    seek(world, 0);
    await settle(world);
    for (let step = 0; step < 6; step++) {
      advance(world, 12_000);
      await settle(world);
    }

    const sent = frameMessages(world);
    expect(sent.length).toBeGreaterThanOrEqual(8);
    expect(world.allocated.length).toBeGreaterThan(0);
    expect(world.allocated.length).toBeLessThanOrEqual(MIX_FEEDER_BLOCKS_PER_LANE * LANES);
    expect(world.allocated.length).toBeLessThan(sent.length);
    for (const bytes of world.allocated) {
      expect(bytes).toBeLessThanOrEqual(READ_AHEAD * 2 * Float32Array.BYTES_PER_ELEMENT);
    }
    expect(frameMessages(world)).toHaveLength(world.processorEnd.ofType('returned').length);
  });

  it('lends at most two buffers per lane, writes nothing more until one comes back, and then goes on', async () => {
    const world = makeWorld({ transport: 'port', lanes: 2 });
    world.returnBuffers = false;
    sendPlan(world, planOf(LONG_A));
    seek(world, 0);
    await settle(world);
    for (let step = 0; step < 4; step++) {
      advance(world, 12_000);
      await settle(world);
    }

    expect(MIX_FEEDER_BLOCKS_PER_LANE).toBe(2);
    expect(frameMessages(world)).toHaveLength(4);
    expect(world.allocated).toHaveLength(4);

    world.returnBuffers = true;
    returnBuffers(world);
    await settle(world);

    expect(frameMessages(world).length).toBeGreaterThan(4);
    expect(world.allocated).toHaveLength(4);
  });

  it('does not reuse a returned buffer that is not the size of a block', async () => {
    const world = makeWorld({ transport: 'port', lanes: 1 });
    world.returnBuffers = false;
    sendPlan(world, planOf(LONG_A));
    seek(world, 0);
    await settle(world);
    advance(world, 12_000);
    await settle(world);
    expect(frameMessages(world)).toHaveLength(MIX_FEEDER_BLOCKS_PER_LANE);
    expect(world.allocated).toHaveLength(MIX_FEEDER_BLOCKS_PER_LANE);

    const stray = new ArrayBuffer(16);
    world.processorEnd.postMessage({ type: 'returned', buffer: stray }, { transfer: [stray] });
    await settle(world);

    expect(world.allocated).toHaveLength(MIX_FEEDER_BLOCKS_PER_LANE + 1);
    expect(hostMessages(world, 'failed')).toEqual([]);
    for (const sent of world.feederEnd.sent.filter((entry) => entry.message.type === 'frames')) {
      const block = sent.message.block as MixRingBlock;
      expect(sent.samplesLength).toBe(block.frames * 2);
    }
    expect(held(world, 'fp-a', 12_000)).toEqual({ count: 24_000, wrong: [] });
  });

  it('stops in the middle of a fill when the buffers run out: three runs and eight buffers leave exactly eight blocks', async () => {
    const world = makeWorld({ transport: 'port', lanes: 4 });
    world.returnBuffers = false;
    sendPlan(
      world,
      planOf(
        { fingerprint: 'fp-a', from: 0, to: 240_000, src: 0 },
        { fingerprint: 'fp-b', from: 0, to: 240_000, src: 0 },
        { fingerprint: 'fp-c', from: 0, to: 240_000, src: 0 },
      ),
    );
    seek(world, 0);
    await settle(world);
    for (let step = 0; step < 4; step++) {
      advance(world, 12_000);
      await settle(world);
    }

    expect(frameMessages(world)).toHaveLength(MIX_FEEDER_BLOCKS_PER_LANE * 4);
    expect(world.allocated).toHaveLength(MIX_FEEDER_BLOCKS_PER_LANE * 4);
  });

  it('sizes every buffer for a chunk, half the read-ahead, and the pool for two chunks per lane', async () => {
    const lanes = 2;
    const world = makeWorld({ transport: 'port', lanes });
    world.returnBuffers = false;
    sendPlan(world, planOf(LONG_A));
    seek(world, 0);
    await settle(world);
    for (let step = 0; step < 4; step++) {
      advance(world, 12_000);
      await settle(world);
    }

    const chunkBytes = (READ_AHEAD / 2) * 2 * Float32Array.BYTES_PER_ELEMENT;
    const posted = world.feederEnd.sent.filter((entry) => entry.message.type === 'frames');
    expect(posted).toHaveLength(MIX_FEEDER_BLOCKS_PER_LANE * lanes);
    for (const sent of posted) {
      expect(sent.transferBytes).toHaveLength(1);
      expect(sent.transferBytes[0]).toBeLessThanOrEqual(chunkBytes);
    }
    expect(world.allocated).toHaveLength(MIX_FEEDER_BLOCKS_PER_LANE * lanes);
    for (const bytes of world.allocated) expect(bytes).toBeLessThanOrEqual(chunkBytes);
    const pool = world.allocated.reduce((sum, bytes) => sum + bytes, 0);
    expect(pool).toBeLessThanOrEqual(lanes * MIX_FEEDER_BLOCKS_PER_LANE * chunkBytes);
  });

  it('does not announce the epoch primed while a fill cut short by the buffers leaves the frontier before the read-ahead', async () => {
    const world = makeWorld({ transport: 'port', lanes: 2 });
    world.returnBuffers = false;
    sendPlan(
      world,
      planOf(
        { fingerprint: 'fp-a', from: 0, to: 240_000, src: 0 },
        { fingerprint: 'fp-b', from: 0, to: 240_000, src: 0 },
      ),
    );
    seek(world, 0);
    await settle(world);
    expect(frameMessages(world)).toHaveLength(MIX_FEEDER_BLOCKS_PER_LANE * 2);
    expect(world.unreturned).toHaveLength(MIX_FEEDER_BLOCKS_PER_LANE * 2);

    // Three of the four buffers come back, so the second epoch's second fill gets a buffer for one run and not the other.
    for (const buffer of world.unreturned.splice(0, 3)) {
      world.processorEnd.postMessage({ type: 'returned', buffer }, { transfer: [buffer] });
    }
    seek(world, 60_000);
    await settle(world);

    const inSecondEpoch = (): Record<string, unknown>[] =>
      frameMessages(world).filter((message) => (message.block as MixRingBlock).epoch === 2);
    expect(inSecondEpoch()).toHaveLength(3);
    expect(world.feederEnd.ofType('primed').map((message) => message.epoch)).toEqual([1]);

    // The cut fill ends the pass: nothing is read again while no buffer is free.
    const readsWhileCut = world.audio.reads.length;
    expect(readsWhileCut).toBe(8);
    world.timer.tick();
    await settle(world);
    expect(world.audio.reads).toHaveLength(readsWhileCut);

    // The buffers' return lets the cut run write its half, and only then is the epoch primed.
    returnBuffers(world);
    await settle(world);
    expect(inSecondEpoch()).toHaveLength(4);
    const types = world.feederEnd.sent.map((entry) => entry.message.type);
    expect(world.feederEnd.ofType('primed').map((message) => message.epoch)).toEqual([1, 2]);
    expect(types[types.length - 1]).toBe('primed');
    expect(held(world, 'fp-a', 60_000)).toEqual({ count: 24_000, wrong: [] });
    expect(held(world, 'fp-b', 60_000)).toEqual({ count: 24_000, wrong: [] });
  });
});

// ---------------------------------------------------------------------------------------------
// TR4: both transports leave the same bytes
// ---------------------------------------------------------------------------------------------

describe('TR4: the ring after the port transport holds the bytes the shared transport leaves', () => {
  async function play(transport: MixTransport): Promise<number[]> {
    const world = makeWorld({ transport, readAhead: 4_800, lanes: 3 });
    const plan = planOf(
      { fingerprint: 'fp-a', from: 0, to: 30_000, src: 0, level: 0.5 },
      { fingerprint: 'fp-b', from: 3_000, to: 40_002, src: 600 },
      { fingerprint: 'fp-a', from: 6_000, to: 18_000, src: 60_000 },
    );
    sendPlan(world, plan);
    seek(world, 0);
    await settle(world);
    advance(world, 2_000);
    await settle(world);
    advance(world, 9_000);
    await settle(world);
    seek(world, 12_000);
    await settle(world);
    advance(world, 4_000);
    await settle(world);
    sendPlan(world, planOf({ fingerprint: 'fp-a', from: 0, to: 40_002, src: 0 }));
    await settle(world);
    advance(world, 3_000);
    await settle(world);
    return Array.from(new Uint8Array(world.buffer));
  }

  it('is byte for byte equal after seeks, advances, and a plan change', async () => {
    const shared = await play('shared');
    const port = await play('port');

    expect(shared.filter((byte) => byte !== 0).length).toBeGreaterThan(20_000);
    expect(port.length).toBe(shared.length);
    const differing = shared.flatMap((byte, index) => (byte === port[index] ? [] : [index]));
    expect(differing.slice(0, 20)).toEqual([]);
  });
});

// ---------------------------------------------------------------------------------------------
// Interleavings, seeded
// ---------------------------------------------------------------------------------------------

describe('interleavings: seeded walks of releases, deliveries, ticks, advances, seeks, plans, and reopens', () => {
  const FINGERPRINTS = ['fp-a', 'fp-b', 'fp-c'];
  const WALK_READ_AHEAD = 1_200;
  const PLANS: SegmentSpec[][] = [
    [
      { fingerprint: 'fp-a', from: 0, to: 6_000, src: 0 },
      { fingerprint: 'fp-b', from: 600, to: 12_000, src: 300 },
    ],
    [
      { fingerprint: 'fp-a', from: 0, to: 6_000, src: 0, level: 0.5 },
      { fingerprint: 'fp-b', from: 600, to: 12_000, src: 300 },
    ],
    [
      { fingerprint: 'fp-a', from: 0, to: 9_000, src: 0 },
      { fingerprint: 'fp-c', from: 1_200, to: 12_000, src: 6_000 },
    ],
    [],
    [
      { fingerprint: 'fp-a', from: 0, to: 6_000, src: 0 },
      { fingerprint: 'fp-b', from: 0, to: 6_000, src: 0, speed: 2 },
      { fingerprint: 'fp-c', from: 0, to: 12_000, src: 0 },
    ],
    [
      { fingerprint: 'fp-a', from: 0, to: 6_000, src: 0 },
      { fingerprint: 'fp-a', from: 0, to: 12_000, src: 3_000 },
      { fingerprint: 'fp-c', from: 3_000, to: 9_000, src: 600 },
    ],
  ];

  function probe(world: World, random: () => number): void {
    for (const fingerprint of FINGERPRINTS) {
      const start = Math.floor(random() * 14_000);
      const result = heldFrom(world.reader, fingerprint, start);
      expect(result.wrong).toEqual([]);
    }
  }

  const checked = { windows: 0 };

  async function walk(transport: MixTransport, seed: number): Promise<void> {
    const random = seededRandom(seed);
    const world = makeWorld({
      transport,
      readAhead: WALK_READ_AHEAD,
      lanes: 3,
      manual: true,
      ignoreSignal: random() < 0.3,
    });

    for (let step = 0; step < 150; step++) {
      const roll = random();
      if (roll < 0.3) {
        if (world.audio.pending.length > 0) {
          world.audio.release(Math.floor(random() * world.audio.pending.length));
        }
      } else if (roll < 0.5) {
        const queues = [world.feederEnd, world.processorEnd].filter(
          (port) => port.inbox.length > 0,
        );
        const hostReady = world.hostQueue.length > 0;
        const pick = Math.floor(random() * (queues.length + (hostReady ? 1 : 0)));
        const queue = queues[pick];
        if (queue !== undefined) {
          queue.deliver();
          world.delivered += 1;
        } else if (hostReady) {
          world.scope.send(world.hostQueue.shift());
          world.delivered += 1;
        }
      } else if (roll < 0.6) {
        world.timer.tick();
      } else if (roll < 0.75) {
        if (world.epoch > 0 && world.reader.isPrimed())
          advance(world, 1 + Math.floor(random() * 200));
      } else if (roll < 0.82) {
        seek(world, Math.floor(random() * 6_000));
      } else if (roll < 0.94) {
        const next = PLANS[Math.floor(random() * PLANS.length)]!;
        world.hostQueue.push({ type: 'plan', plan: planOf(...next) });
      } else {
        world.hostQueue.push({
          type: 'reopen',
          fingerprint: FINGERPRINTS[Math.floor(random() * 3)]!,
        });
      }
      await macrotask();
      probe(world, random);
    }

    // Let everything finish: every wait released, every message delivered, the timer ticked.
    const drain = async (): Promise<void> => {
      for (let round = 0; round < 400; round++) {
        const before = activity(world);
        world.audio.releaseAll();
        while (world.hostQueue.length > 0) world.scope.send(world.hostQueue.shift());
        deliverAll(world);
        world.timer.tick();
        await macrotask();
        await macrotask();
        if (activity(world) === before && world.audio.pending.length === 0) return;
      }
      throw new Error('the walk never settled');
    };
    await drain();

    // Then a plan with audio, a short advance inside it, and the check of what the ring holds.
    const finals = [0, 1, 2, 5];
    const plan = PLANS[finals[Math.floor(random() * finals.length)]!]!;
    sendPlan(world, planOf(...plan));
    if (world.epoch === 0) seek(world, Math.floor(random() * 3_000));
    await drain();
    advance(world, 1 + Math.floor(random() * 300));
    await drain();

    expect(hostMessages(world, 'failed')).toEqual([]);
    expect(world.audio.reads.every((call) => call.frames <= WALK_READ_AHEAD)).toBe(true);
    expect(world.reader.isPrimed()).toBe(true);
    const position = world.epochStart + world.played;
    for (const spec of plan) {
      if ((spec.speed ?? 1) !== 1) continue;
      const low = Math.max(position, spec.from);
      const high = Math.min(position + WALK_READ_AHEAD, spec.to);
      if (low >= high) continue;
      const result = heldFrom(world.reader, spec.fingerprint, low + (spec.src - spec.from));
      expect(result.wrong).toEqual([]);
      expect(result.count).toBeGreaterThanOrEqual(high - low);
      checked.windows += 1;
    }
  }

  it.each(
    TRANSPORTS.flatMap((transport) =>
      [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => [transport, seed] as const),
    ),
  )(
    'keeps the ring right and the read-ahead filled: %s transport, seed %s',
    async (transport, seed) => {
      await walk(transport, seed);
    },
    60_000,
  );

  it('has checked the read-ahead of many segments across the walks above', () => {
    expect(checked.windows).toBeGreaterThanOrEqual(30);
  });
});

// ---------------------------------------------------------------------------------------------
// End to end: feeder, ring, the real processor, and the mixer against a direct mixer call
// ---------------------------------------------------------------------------------------------

class FakeHostPort {
  onmessage: ((event: { data: unknown }) => void) | null = null;
  readonly sent: Record<string, unknown>[] = [];

  postMessage(message: unknown): void {
    this.sent.push(message as Record<string, unknown>);
  }

  close(): void {}
}

class FakeBase {
  readonly fake = new FakeHostPort();
  readonly port = this.fake as unknown as MessagePort;
  readonly received: unknown;

  constructor(received?: unknown) {
    this.received = received;
  }
}

interface RealRig {
  readonly transport: MixTransport;
  readonly world: World;
  readonly hostPort: FakeHostPort;
  readonly processor: { process(inputs: Float32Array[][], outputs: Float32Array[][]): boolean };
  statsId: number;
}

const E2E_RING: MixRingOptions = { readAhead: 9_600, lanes: 4 };
const E2E_PLAN = planOf(
  { fingerprint: 'fp-a', from: 0, to: 18_000, src: 0, level: 0.5 },
  { fingerprint: 'fp-b', from: 6_000, to: 30_000, src: 3_000, level: 0.4 },
  { fingerprint: 'fp-a', from: 9_600, to: 30_000, src: 50_004, level: 0.3 },
);

// A world whose processor side is the real processor, over a ring it builds itself.
function makeRealRig(transport: MixTransport): RealRig {
  const world = makeWorld({
    transport,
    readAhead: E2E_RING.readAhead,
    lanes: E2E_RING.lanes,
    connect: false,
  });
  const Processor = defineMixProcessorWith(FakeBase, { sampleRate: 48_000, currentFrame: 0 }, {});
  const processor = new Processor({ processorOptions: { transport, ring: E2E_RING } });
  const hostPort = (processor as unknown as FakeBase).fake;
  const shared = transport === 'shared' ? (world.buffer as SharedArrayBuffer) : undefined;
  world.processorEnd.onmessage = null;
  hostPort.onmessage?.({
    data: {
      type: 'connect',
      port: asPort(world.processorEnd),
      ...(shared ? { buffer: shared } : {}),
    },
  });
  connect(world);
  return { transport, world, hostPort, processor, statsId: 0 };
}

function toProcessor(rig: RealRig, message: Record<string, unknown>): void {
  rig.hostPort.onmessage?.({ data: message });
}

function processorStats(rig: RealRig): Record<string, unknown> {
  rig.statsId += 1;
  toProcessor(rig, { type: 'stats', id: rig.statsId });
  const reply = rig.hostPort.sent.filter((message) => message.type === 'stats').at(-1);
  if (reply === undefined || reply.id !== rig.statsId) throw new Error('no stats reply');
  return reply.stats as Record<string, unknown>;
}

// The mixer's answer to the same plan over a source that computes the samples directly.
function directMix(plan: MixPlan, start: number, frames: number): Float32Array {
  const source: MixSource = {
    pull(fingerprint, from, count, into) {
      for (let n = 0; n < count; n++) {
        into[n * 2] = value(fingerprint, from + n, 0);
        into[n * 2 + 1] = value(fingerprint, from + n, 1);
      }
      return count;
    },
  };
  const into = new Float32Array(frames * 2);
  createAudioMixer().mix(plan, start, frames, into, source);
  return into;
}

async function runQuanta(
  rig: RealRig,
  quanta: number,
): Promise<{ left: Float32Array; right: Float32Array }> {
  const left = new Float32Array(quanta * 128);
  const right = new Float32Array(quanta * 128);
  for (let q = 0; q < quanta; q++) {
    const outLeft = new Float32Array(128);
    const outRight = new Float32Array(128);
    expect(rig.processor.process([], [[outLeft, outRight]])).toBe(true);
    left.set(outLeft, q * 128);
    right.set(outRight, q * 128);
    await settle(rig.world);
  }
  return { left, right };
}

function mismatches(
  output: { left: Float32Array; right: Float32Array },
  expected: Float32Array,
  start: number,
): number[] {
  const wrong: number[] = [];
  for (let n = 0; n < output.left.length; n++) {
    if (
      !Object.is(output.left[n], expected[n * 2]) ||
      !Object.is(output.right[n], expected[n * 2 + 1])
    ) {
      wrong.push(start + n);
    }
  }
  return wrong;
}

describe.each(TRANSPORTS)(
  'end to end over the %s transport: feeder, ring, processor, mixer',
  (transport) => {
    it('gives samples bit-identical to a direct mixer call, from the first frame and after a seek, with no frame missing', async () => {
      const rig = makeRealRig(transport);
      toProcessor(rig, { type: 'plan', plan: E2E_PLAN });
      rig.world.scope.send({ type: 'plan', plan: E2E_PLAN });
      toProcessor(rig, { type: 'seek', epoch: 1, frame: 0 });
      await settle(rig.world);
      expect(processorStats(rig)).toMatchObject({ primed: true, epoch: 1, position: 0 });
      toProcessor(rig, { type: 'play' });

      const first = await runQuanta(rig, 160);

      expect(first.left.length).toBe(20_480);
      expect(mismatches(first, directMix(E2E_PLAN, 0, 20_480), 0)).toEqual([]);
      expect(processorStats(rig)).toMatchObject({
        position: 20_480,
        framesMissing: 0,
        quantaMixed: 160,
      });

      toProcessor(rig, { type: 'seek', epoch: 2, frame: 15_000 });
      await settle(rig.world);
      expect(processorStats(rig)).toMatchObject({ primed: true, epoch: 2, position: 15_000 });
      const after = await runQuanta(rig, 100);

      expect(mismatches(after, directMix(E2E_PLAN, 15_000, 12_800), 15_000)).toEqual([]);
      expect(processorStats(rig)).toMatchObject({
        anchor: { position: 15_000 },
        position: 27_800,
        framesMissing: 0,
      });
      expect(rig.world.feederHost.sent).toEqual([]);
    });

    it('mixes the same samples after an edit that changes gains and one that moves a segment, during play', async () => {
      const rig = makeRealRig(transport);
      toProcessor(rig, { type: 'plan', plan: E2E_PLAN });
      rig.world.scope.send({ type: 'plan', plan: E2E_PLAN });
      toProcessor(rig, { type: 'seek', epoch: 1, frame: 0 });
      await settle(rig.world);
      toProcessor(rig, { type: 'play' });
      await runQuanta(rig, 20);

      const louder = planOf(
        { fingerprint: 'fp-a', from: 0, to: 18_000, src: 0, level: 0.9 },
        { fingerprint: 'fp-b', from: 6_000, to: 30_000, src: 3_000, level: 0.1 },
        { fingerprint: 'fp-a', from: 9_600, to: 30_000, src: 50_004, level: 0.3 },
      );
      toProcessor(rig, { type: 'plan', plan: louder });
      rig.world.scope.send({ type: 'plan', plan: louder });
      await settle(rig.world);
      const gainOnly = await runQuanta(rig, 40);
      expect(mismatches(gainOnly, directMix(louder, 2_560, 5_120), 2_560)).toEqual([]);

      const moved = planOf(
        { fingerprint: 'fp-a', from: 0, to: 18_000, src: 0, level: 0.9 },
        { fingerprint: 'fp-b', from: 6_000, to: 30_000, src: 9_000, level: 0.1 },
        { fingerprint: 'fp-a', from: 9_600, to: 30_000, src: 50_004, level: 0.3 },
      );
      toProcessor(rig, { type: 'plan', plan: moved });
      rig.world.scope.send({ type: 'plan', plan: moved });
      await settle(rig.world);
      const position = (processorStats(rig).position as number) ?? 0;
      const afterMove = await runQuanta(rig, 40);

      expect(mismatches(afterMove, directMix(moved, position, 5_120), position)).toEqual([]);
      expect(processorStats(rig).framesMissing).toBe(0);
    });
  },
);

// ---------------------------------------------------------------------------------------------
// The default timer
// ---------------------------------------------------------------------------------------------

describe('startMixFeeder', () => {
  it('checks every 10 ms with a real interval from connect until close', () => {
    vi.useFakeTimers();
    const scope = new FakeScope();
    const audio = new FakeAudio();
    startMixFeeder(scope, { source: audio.source });
    const [feederEnd] = portPair();
    const [feederHost] = portPair();

    expect(vi.getTimerCount()).toBe(0);
    scope.send({
      type: 'connect',
      port: asPort(feederEnd),
      host: asPort(feederHost),
      transport: 'port',
      ring: { readAhead: 4_800, lanes: 2 },
    });
    expect(vi.getTimerCount()).toBe(1);
    vi.advanceTimersByTime(35);
    expect(vi.getTimerCount()).toBe(1);

    scope.send({ type: 'close' });
    expect(vi.getTimerCount()).toBe(0);
  });
});
