import type { AudioSegment, Fingerprint } from '@moviemaker/core';

import { createMixFeed } from './mix-feed';
import type { MixFeed } from './mix-feed';
import { audibleFrames, segmentFrames } from './mix-frames';
import type {
  MixFeederConnectMessage,
  MixFeederToHost,
  MixFlushedMessage,
  MixHostToFeeder,
  MixPositionMessage,
  MixProcessorToFeeder,
  MixReturnedMessage,
  MixTransport,
} from './mix-protocol';
import { createMixRingWriter, mixRingLayout } from './mix-ring';
import type { MixRingWriter } from './mix-ring';
import type { MixPlan } from './mixer';
import type { PreparedAudioSource } from './prepared-audio';

/** The feeding worker's side: answers the host's connect message on `scope`. */
export interface MixFeederScope {
  addEventListener(type: 'message', listener: (event: MessageEvent<unknown>) => void): void;
}

export interface MixFeederOptions {
  readonly source: PreparedAudioSource;
}

/** Test hooks of `startMixFeederWith`; `startMixFeeder` uses the defaults. */
export interface MixFeederInternals {
  /** Calls `tick` every `ms` until the returned function is called; default `setInterval`. */
  readonly every?: (ms: number, tick: () => void) => () => void;
  /** Where the buffers lent to the processor come from; default `new ArrayBuffer`. */
  readonly allocate?: (bytes: number) => ArrayBuffer;
}

/** The feeder checks whether it has to write every 10 ms, and after each fill. */
export const MIX_FEEDER_CHECK_MS = 10;
/** Output frames (200 ms) written before the processor is told the epoch is primed, at most the read-ahead. */
export const MIX_FEEDER_PRIME_FRAMES = 9_600;
/** With 'port', the blocks in flight per lane: the buffers lent to the processor and not yet returned. */
export const MIX_FEEDER_BLOCKS_PER_LANE = 2;

const CHANNELS = 2;
// The ring's control words (mix-ring.ts): the reader's epoch, then its play position in the epoch.
const CONTROL_EPOCH = 0;
const CONTROL_PLAYED = 1;

/** The output frames [first, last) at which one or more speed-1 segments of one fingerprint and shift are audible. */
interface RunSpec {
  readonly fingerprint: Fingerprint;
  readonly shift: number;
  readonly first: number;
  readonly last: number;
}

/** A run being written: its lane holds the source frames of output frames [start, pos). */
interface Run extends RunSpec {
  lane: number;
  start: number;
  pos: number;
}

interface Connection {
  readonly processor: MessagePort;
  readonly host: MessagePort;
  readonly transport: MixTransport;
  readonly readAhead: number;
  readonly chunkFrames: number;
  readonly primeFrames: number;
  readonly blockBytes: number;
  readonly blockLimit: number;
  readonly writer: MixRingWriter;
  /** The shared ring's control words; null with 'port'. */
  readonly control: Int32Array | null;
  readonly feed: MixFeed;
  readonly scratch: Float32Array;
}

export function startMixFeeder(scope: MixFeederScope, options: MixFeederOptions): void {
  startMixFeederWith(scope, options, {});
}

function defaultEvery(ms: number, tick: () => void): () => void {
  const id = setInterval(tick, ms);
  return () => clearInterval(id);
}

function errorText(error: unknown): string {
  return error instanceof Error ? `${error.name}: ${error.message}` : String(error);
}

/** Segments at speed 1 that share a fingerprint and a shift and whose audible frames touch share one run, in plan order. */
function planRuns(segments: readonly AudioSegment[]): RunSpec[] {
  const specs: { fingerprint: Fingerprint; shift: number; first: number; last: number }[] = [];
  for (const segment of segments) {
    if (segment.mapping.speed !== 1) continue;
    const covered = segmentFrames(
      segment.start,
      segment.end,
      segment.mapping.in,
      segment.mapping.out,
    );
    const { first, last } = audibleFrames(covered);
    if (first >= last) continue;

    const shift = covered.sourceShift;
    const touching = specs.filter(
      (spec) =>
        spec.fingerprint === segment.fingerprint &&
        spec.shift === shift &&
        spec.first <= last &&
        first <= spec.last,
    );
    const target = touching[0];
    if (target === undefined) {
      specs.push({ fingerprint: segment.fingerprint, shift, first, last });
      continue;
    }
    for (const other of touching.slice(1)) {
      target.first = Math.min(target.first, other.first);
      target.last = Math.max(target.last, other.last);
      specs.splice(specs.indexOf(other), 1);
    }
    target.first = Math.min(target.first, first);
    target.last = Math.max(target.last, last);
  }
  return specs;
}

export function startMixFeederWith(
  scope: MixFeederScope,
  options: MixFeederOptions,
  internals: MixFeederInternals,
): void {
  const every = internals.every ?? defaultEvery;
  const allocate = internals.allocate ?? ((bytes: number) => new ArrayBuffer(bytes));

  let conn: Connection | null = null;
  let hostPort: MessagePort | null = null;
  let stopTimer: (() => void) | null = null;
  let stopped = false;
  let detached = false;

  let plan: MixPlan | null = null;
  let specs: readonly RunSpec[] = [];
  let runs: Run[] = [];

  // The epoch the processor reads, its first output frame, whether it was told the epoch is primed,
  // and the output frame up to which every audible run is written.
  let epoch = 0;
  let epochStart = 0;
  let primed = false;
  let frontier = 0;
  // With 'port': frames played in the epoch, as the processor last said.
  let portPlayed = 0;

  // The fill in flight; every change that makes it stale aborts it, and a feed that is aborted returns aborted.
  let abort: AbortController | null = null;
  let pumping = false;
  let dirty = false;

  let exhausted = 0;
  const refusals = new Set<string>();
  const spare: ArrayBuffer[] = [];
  let inFlight = 0;

  function post(c: Connection, message: MixFeederToHost): void {
    c.host.postMessage(message);
  }

  function abortFill(): void {
    abort?.abort();
    abort = null;
  }

  function stop(): void {
    if (stopped) return;
    stopped = true;
    abortFill();
    stopTimer?.();
    stopTimer = null;
    conn?.feed.close();
  }

  function fail(error: unknown): void {
    stop();
    try {
      hostPort?.postMessage({ type: 'failed', message: errorText(error) });
    } catch {
      // A host port that cannot take a message cannot be told.
    }
  }

  function close(): void {
    stop();
    if (conn === null || detached) return;
    detached = true;
    conn.processor.onmessage = null;
    conn.processor.close();
    conn.host.close();
  }

  function playedFrames(c: Connection): number {
    if (c.control === null) return portPlayed;
    return Atomics.load(c.control, CONTROL_EPOCH) === epoch
      ? Atomics.load(c.control, CONTROL_PLAYED)
      : 0;
  }

  function freshRun(spec: RunSpec): Run {
    return { ...spec, lane: -1, start: 0, pos: 0 };
  }

  // Keeps each run of `specs` whose lane already holds the frames the play position needs, frees the others, and restarts at `position`.
  function resync(c: Connection, position: number, reopened?: Fingerprint): void {
    const old = runs;
    const claimed = new Set<Run>();
    runs = specs.map((spec) => {
      const wanted = Math.max(spec.first, position);
      const kept = old.find(
        (run) =>
          run.lane >= 0 &&
          !claimed.has(run) &&
          run.fingerprint === spec.fingerprint &&
          run.fingerprint !== reopened &&
          run.shift === spec.shift &&
          run.start <= wanted &&
          wanted <= run.pos,
      );
      if (kept === undefined) return freshRun(spec);
      claimed.add(kept);
      return Object.assign(kept, { first: spec.first, last: spec.last });
    });
    for (const run of old) {
      if (run.lane >= 0 && !claimed.has(run)) c.writer.freeLane(run.lane);
    }
    frontier = position;
  }

  function assignLane(c: Connection, run: Run, start: number): boolean {
    const from = Math.max(run.first, start);
    const lane = c.writer.assign(run.fingerprint, from + run.shift, run.shift);
    if (lane < 0) {
      const key = `${run.fingerprint}|${run.shift}|${run.first}|${run.last}`;
      if (!refusals.has(key)) {
        refusals.add(key);
        exhausted += 1;
        post(c, { type: 'lanes', exhausted });
      }
      return false;
    }
    run.lane = lane;
    run.start = from;
    run.pos = from;
    return true;
  }

  function acquire(c: Connection): ArrayBuffer | null {
    if (inFlight >= c.blockLimit) return null;
    inFlight += 1;
    return spare.pop() ?? allocate(c.blockBytes);
  }

  // Appends the frames of output frames [run.pos, to) to the run's lane, as many as the lane has room for.
  function copyRun(c: Connection, run: Run, to: number): void {
    const wanted = to - run.pos;
    let buffer: ArrayBuffer | null = null;
    let target = c.scratch;
    if (c.transport === 'port') {
      buffer = acquire(c);
      if (buffer === null) return;
      target = new Float32Array(buffer);
    }

    let got = 0;
    while (got < wanted) {
      const count = c.feed.pull(
        run.fingerprint,
        run.pos + got + run.shift,
        wanted - got,
        target.subarray(got * CHANNELS),
      );
      if (count <= 0) {
        throw new Error(
          `the feed holds no source frame ${run.pos + got + run.shift} of ${run.fingerprint}`,
        );
      }
      got += count;
    }
    const block = c.writer.write(run.lane, target, got);
    run.pos += block.frames;
    if (buffer === null) return;

    if (block.frames === 0) {
      spare.push(buffer);
      inFlight -= 1;
      return;
    }
    c.processor.postMessage(
      { type: 'frames', block, samples: new Float32Array(buffer, 0, block.frames * CHANNELS) },
      { transfer: [buffer] },
    );
  }

  // Writes what a fill of output frames [start, start + length) read into the runs' lanes, and moves the frontier.
  function writeFilled(c: Connection, start: number, length: number): void {
    const end = start + length;
    const played = epochStart + playedFrames(c);
    let next = end;
    for (const run of runs) {
      if (run.last <= played) {
        if (run.lane >= 0) c.writer.freeLane(run.lane);
        run.lane = -1;
        continue;
      }
      if (run.last <= start || run.first >= end) continue;
      if (run.lane < 0 && !assignLane(c, run, start)) continue;

      const to = Math.min(end, run.last);
      if (run.pos < to) copyRun(c, run, to);
      if (run.pos < to) next = Math.min(next, run.pos);
    }
    frontier = next;
  }

  function announcePrimed(c: Connection): void {
    primed = true;
    if (c.transport === 'shared') c.writer.markPrimed(epoch);
    else c.processor.postMessage({ type: 'primed', epoch });
  }

  async function work(c: Connection): Promise<void> {
    while (!stopped && plan !== null) {
      // With 'port', nothing can be written until the processor returns a buffer.
      if (c.transport === 'port' && inFlight >= c.blockLimit) return;
      const played = epochStart + playedFrames(c);
      if (frontier < played) resync(c, played);

      const primeEnd = epochStart + c.primeFrames;
      let length: number;
      if (!primed) length = primeEnd - frontier;
      else if (frontier < played + c.readAhead) length = c.chunkFrames;
      else return;

      const start = frontier;
      const controller = new AbortController();
      abort = controller;
      const result = await c.feed.fill(plan, start, length, { signal: controller.signal });
      if (abort === controller) abort = null;
      if (result.issues.length > 0 && !stopped) post(c, { type: 'issues', issues: result.issues });
      // What aborted it also asked for another pass, which `pump` runs when this one ends.
      if (stopped || result.aborted) return;

      // A fill the play position has passed is dropped; the top of the loop jumps ahead.
      if (start + length <= epochStart + playedFrames(c)) continue;
      writeFilled(c, start, length);
      if (!primed && frontier >= primeEnd) announcePrimed(c);
      if (frontier === start) return;
    }
  }

  function pump(): void {
    const c = conn;
    if (stopped || c === null || epoch === 0) return;
    if (pumping) {
      dirty = true;
      return;
    }
    pumping = true;
    dirty = false;
    void work(c)
      .catch(fail)
      .finally(() => {
        pumping = false;
        if (dirty) pump();
      });
  }

  function connect(message: MixFeederConnectMessage): void {
    if (conn !== null || stopped) return;
    const { port, host, transport, ring, buffer } = message;
    hostPort = typeof host === 'object' && host !== null ? host : null;
    if (transport !== 'shared' && transport !== 'port') {
      throw new TypeError(`transport must be 'shared' or 'port', got ${String(transport)}`);
    }
    const { lanes } = mixRingLayout(ring);
    let writer: MixRingWriter;
    let control: Int32Array | null = null;
    if (transport === 'shared') {
      if (buffer === undefined) {
        throw new TypeError("the 'shared' transport needs the ring's buffer");
      }
      writer = createMixRingWriter(ring, buffer);
      control = new Int32Array(buffer);
    } else {
      writer = createMixRingWriter(ring);
    }

    const chunkFrames = Math.max(1, Math.floor(ring.readAhead / 2));
    const primeFrames = Math.min(MIX_FEEDER_PRIME_FRAMES, ring.readAhead);
    const largest = Math.max(chunkFrames, primeFrames);
    conn = {
      processor: port,
      host,
      transport,
      readAhead: ring.readAhead,
      chunkFrames,
      primeFrames,
      blockBytes: largest * CHANNELS * Float32Array.BYTES_PER_ELEMENT,
      blockLimit: MIX_FEEDER_BLOCKS_PER_LANE * lanes,
      writer,
      control,
      feed: createMixFeed(options.source, { maxFrames: ring.readAhead }),
      scratch: new Float32Array(largest * CHANNELS),
    };
    port.onmessage = onProcessorMessage;
    stopTimer = every(MIX_FEEDER_CHECK_MS, pump);
  }

  function replacePlan(next: MixPlan): void {
    if (typeof next !== 'object' || next === null || !Array.isArray(next.audio)) {
      throw new TypeError('a plan message carries a plan with an audio array');
    }
    const nextSpecs = planRuns(next.audio);
    plan = next;
    specs = nextSpecs;
    if (conn === null || epoch === 0) return;
    abortFill();
    resync(conn, epochStart + playedFrames(conn));
    pump();
  }

  function reopen(fingerprint: Fingerprint): void {
    const c = conn;
    if (c === null) return;
    c.feed.reopen(fingerprint);
    if (epoch === 0 || !runs.some((run) => run.fingerprint === fingerprint)) return;
    // Silence already written for it is not rewritten: its runs restart at the play position.
    abortFill();
    resync(c, epochStart + playedFrames(c), fingerprint);
    pump();
  }

  function onHostMessage(event: MessageEvent<unknown>): void {
    const message = event.data as MixHostToFeeder | null;
    if (typeof message !== 'object' || message === null) return;
    if (stopped && message.type !== 'close') return;
    try {
      switch (message.type) {
        case 'connect':
          connect(message);
          break;
        case 'plan':
          replacePlan(message.plan);
          break;
        case 'reopen':
          reopen(message.fingerprint);
          break;
        case 'close':
          close();
          break;
      }
    } catch (error) {
      fail(error);
    }
  }

  function handleFlushed(c: Connection, message: MixFlushedMessage): void {
    const { epoch: next, frame } = message;
    if (next <= epoch) return;
    c.writer.beginEpoch(next, frame);
    abortFill();
    epoch = next;
    epochStart = frame;
    frontier = frame;
    primed = false;
    portPlayed = 0;
    refusals.clear();
    runs = specs.map(freshRun);
    pump();
  }

  function handlePosition(c: Connection, message: MixPositionMessage): void {
    const { epoch: reported, played } = message;
    if (c.transport !== 'port' || reported !== epoch) return;
    if (!Number.isSafeInteger(played) || played < portPlayed) return;
    portPlayed = played;
    c.writer.setPlayed(played);
    pump();
  }

  function handleReturned(c: Connection, message: MixReturnedMessage): void {
    if (c.transport !== 'port') return;
    inFlight = Math.max(0, inFlight - 1);
    if (message.buffer instanceof ArrayBuffer && message.buffer.byteLength === c.blockBytes) {
      spare.push(message.buffer);
    }
    pump();
  }

  function onProcessorMessage(event: MessageEvent<unknown>): void {
    const c = conn;
    const message = event.data as MixProcessorToFeeder | null;
    if (stopped || c === null || typeof message !== 'object' || message === null) return;
    try {
      switch (message.type) {
        case 'flushed':
          handleFlushed(c, message);
          break;
        case 'position':
          handlePosition(c, message);
          break;
        case 'returned':
          handleReturned(c, message);
          break;
      }
    } catch (error) {
      fail(error);
    }
  }

  scope.addEventListener('message', onHostMessage);
}
