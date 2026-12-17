import type { PreviewClock, PreviewClockReading } from '@moviemaker/audio';
import type { Micros } from '@moviemaker/core';
import type { EnginePort } from '@moviemaker/engine';

/** A frame answered more than this after its time was heard is late (architecture §15's A/V criterion). */
export const LATE_AFTER_US: Micros = 45_000;
/** How many round trips and animation-frame intervals the lead is taken from. */
export const LEAD_WINDOW = 8;
/** One animation frame at 60 Hz, in milliseconds. */
export const DEFAULT_FRAME_INTERVAL_MS = 16.7;
/** The sync pattern: a flash and a beep each second, each lasting 100 ms. */
export const FLASH_PERIOD_US: Micros = 1_000_000;
export const FLASH_LENGTH_US: Micros = 100_000;

/** The median; for an even count, the mean of the two in the middle. */
export function median(values: readonly number[]): number {
  if (values.length === 0) throw new RangeError('the median of no values');
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2 === 1 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
}

/** Where a run starts when asked to play from `t`: from the start once the movie has ended. */
export function syncStartTime(t: Micros, duration: Micros): Micros {
  return t >= duration ? 0 : t;
}

export interface FlashRecord {
  readonly k: number;
  /** When beep k is heard: the instant the clock reads k s, in `performance.now()`'s milliseconds; null until it does. */
  readonly heardAt: number | null;
  /** When the first frame with a time in [k s, k s + 100 ms), posted while the clock ran, was answered; null until one is. */
  readonly answeredAt: number | null;
  /** `answeredAt` plus one animation-frame interval (when the frame is shown) minus `heardAt`; null until both are known. */
  readonly offsetMs: number | null;
}

export interface FlashLog {
  /** The clock read `t` while running at `instant`. */
  noteClock(instant: number, t: Micros): void;
  /** A frame of time `t` was answered at `at`, with the animation-frame interval estimated then. */
  noteAnswer(at: number, t: Micros, intervalMs: number): void;
  records(): readonly FlashRecord[];
}

interface FlashRow {
  heardAt: number | null;
  answeredAt: number | null;
  intervalMs: number;
}

/** Records flashes `ceil(from / 1 s)` to `count - 1` of a run that starts at `from`. */
export function createFlashLog(from: Micros, count: number): FlashLog {
  const first = Math.ceil(from / FLASH_PERIOD_US);
  const rows = new Map<number, FlashRow>();
  for (let k = first; k < count; k += 1) {
    rows.set(k, { heardAt: null, answeredAt: null, intervalMs: DEFAULT_FRAME_INTERVAL_MS });
  }
  let nextHeard = first;
  return {
    noteClock(instant, t) {
      // The clock runs at one microsecond per microsecond between two reads, so a crossing is found by going back.
      while (nextHeard < count && nextHeard * FLASH_PERIOD_US <= t) {
        rows.get(nextHeard)!.heardAt = instant - (t - nextHeard * FLASH_PERIOD_US) / 1000;
        nextHeard += 1;
      }
    },
    noteAnswer(at, t, intervalMs) {
      const k = Math.floor(t / FLASH_PERIOD_US);
      if (t - k * FLASH_PERIOD_US >= FLASH_LENGTH_US) return;
      const row = rows.get(k);
      if (row === undefined || row.answeredAt !== null) return;
      row.answeredAt = at;
      row.intervalMs = intervalMs;
    },
    records() {
      return [...rows].map(([k, row]) => ({
        k,
        heardAt: row.heardAt,
        answeredAt: row.answeredAt,
        offsetMs:
          row.heardAt === null || row.answeredAt === null
            ? null
            : row.answeredAt + row.intervalMs - row.heardAt,
      }));
    },
  };
}

export type SyncClock = Pick<PreviewClock, 'read'>;

export type SyncTick =
  | { readonly action: 'render'; readonly t: Micros }
  /** A render is in flight, so nothing is posted. */
  | { readonly action: 'wait' }
  /** The clock has nothing new to draw: its time for the display instant is the last one posted, or before it. */
  | { readonly action: 'hold' }
  /** The clock has reached the end of the movie. */
  | { readonly action: 'ended' };

export interface SyncCounters {
  readonly ticks: number;
  readonly posted: number;
  readonly answered: number;
  /** Answers that were `frame-skipped`. */
  readonly skipped: number;
  readonly late: number;
  /** The largest lateness of an answered frame in µs, never below 0. */
  readonly maxLatenessUs: number;
  /** The last answered frame's lateness in µs (negative when it came early); null before one. */
  readonly lastLatenessUs: number | null;
  /** Ticks that posted nothing because a render was in flight: the frames dropped. */
  readonly waits: number;
  readonly holds: number;
  /** Ticks that found the clock already past the time to ask for, and posted nothing. */
  readonly behindClock: number;
}

export interface SyncDriverOptions {
  /** Milliseconds in `performance.now()`'s origin. */
  readonly now: () => number;
  /** How many flashes the plan has, for `flashes()`; 0 for a plan with none. */
  readonly flashCount: number;
}

export interface SyncDriver {
  /** Begins a run at `from` on `clock`; a render still in flight from before is waited for and not judged. */
  restart(clock: SyncClock, from: Micros): void;
  /** One animation frame, whose timestamp is `frameTime`: the render to post, if any. */
  tick(frameTime: number): SyncTick;
  /** The render in flight was answered. */
  answered(skipped: boolean): void;
  /** The estimate of how long after a post its picture is seen, in milliseconds. */
  leadMs(): number;
  counters(): SyncCounters;
  flashes(): readonly FlashRecord[];
}

interface InFlight {
  readonly t: Micros;
  readonly at: number;
  /** The clock was running, not holding, when it was posted. */
  readonly running: boolean;
  readonly stale: boolean;
}

export function createSyncDriver(options: SyncDriverOptions): SyncDriver {
  const { now, flashCount } = options;
  let clock: SyncClock | undefined;
  let flashLog = createFlashLog(0, 0);
  let inFlight: InFlight | undefined;
  let lastPostedT: Micros | undefined;
  // Kept through a skipped answer, which clears `lastPostedT` so the same time is asked again.
  let latestPostedT: Micros | undefined;
  let lastFrameTime: number | undefined;
  let roundTrips: number[] = [];
  let intervals: number[] = [];
  let ticks = 0;
  let posted = 0;
  let answeredCount = 0;
  let skippedCount = 0;
  let late = 0;
  let maxLateness = 0;
  let lastLateness: number | null = null;
  let waits = 0;
  let holds = 0;
  let behind = 0;

  const keepLast = (values: number[], value: number): number[] =>
    [...values, value].slice(-LEAD_WINDOW);

  const frameIntervalMs = (): number =>
    intervals.length === 0 ? DEFAULT_FRAME_INTERVAL_MS : median(intervals);

  const leadMs = (): number =>
    roundTrips.length < LEAD_WINDOW
      ? 2 * DEFAULT_FRAME_INTERVAL_MS
      : median(roundTrips) + frameIntervalMs();

  const running = (): SyncClock => {
    if (clock === undefined) throw new Error('the sync driver has no run');
    return clock;
  };

  return {
    restart(newClock, from) {
      clock = newClock;
      flashLog = createFlashLog(from, flashCount);
      if (inFlight !== undefined) inFlight = { ...inFlight, stale: true };
      lastPostedT = undefined;
      latestPostedT = undefined;
      lastFrameTime = undefined;
    },

    tick(frameTime) {
      const current = running();
      ticks += 1;
      if (lastFrameTime !== undefined) intervals = keepLast(intervals, frameTime - lastFrameTime);
      lastFrameTime = frameTime;

      const at = now();
      const shownAt = at + leadMs();
      const reading: PreviewClockReading = current.read(shownAt);
      if (reading.state === 'ended') {
        if (current.read(at).state === 'ended') return { action: 'ended' };
        holds += 1;
        return { action: 'hold' };
      }
      if (reading.state === 'running') flashLog.noteClock(shownAt, reading.t);
      if (inFlight !== undefined) {
        waits += 1;
        return { action: 'wait' };
      }
      if (reading.t === lastPostedT) {
        holds += 1;
        return { action: 'hold' };
      }
      if (reading.t < current.read(at).t) {
        behind += 1;
        return { action: 'hold' };
      }
      // A shrinking lead can put the display instant's time before the last post: the picture never goes back.
      if (latestPostedT !== undefined && reading.t < latestPostedT) {
        holds += 1;
        return { action: 'hold' };
      }
      inFlight = { t: reading.t, at, running: reading.state === 'running', stale: false };
      lastPostedT = reading.t;
      latestPostedT = reading.t;
      posted += 1;
      return { action: 'render', t: reading.t };
    },

    answered(skipped) {
      const flight = inFlight;
      if (flight === undefined) return;
      inFlight = undefined;
      const at = now();
      answeredCount += 1;
      if (skipped) {
        skippedCount += 1;
        lastPostedT = undefined;
      }
      if (flight.stale) return;
      roundTrips = keepLast(roundTrips, at - flight.at);
      if (skipped) return;
      const lateness = running().read(at).t - flight.t;
      lastLateness = lateness;
      if (lateness > LATE_AFTER_US) late += 1;
      maxLateness = Math.max(maxLateness, lateness);
      // A frame drawn while the clock held is on screen long before its beep is heard.
      if (flight.running) flashLog.noteAnswer(at, flight.t, frameIntervalMs());
    },

    leadMs,

    counters: () => ({
      ticks,
      posted,
      answered: answeredCount,
      skipped: skippedCount,
      late,
      maxLatenessUs: maxLateness,
      lastLatenessUs: lastLateness,
      waits,
      holds,
      behindClock: behind,
    }),

    flashes: () => flashLog.records(),
  };
}

/** The page's development command to the engine worker. */
export const RENDER_DELAY_MESSAGE = 'playground:render-delay';

export interface RenderDelayCommand {
  readonly type: typeof RENDER_DELAY_MESSAGE;
  readonly ms: number;
}

const isObjectWithType = (data: unknown): data is { readonly type: unknown } =>
  typeof data === 'object' && data !== null && 'type' in data;

export function isRenderDelayCommand(data: unknown): data is RenderDelayCommand {
  return (
    isObjectWithType(data) &&
    data.type === RENDER_DELAY_MESSAGE &&
    'ms' in data &&
    typeof data.ms === 'number' &&
    Number.isFinite(data.ms) &&
    data.ms >= 0
  );
}

const waitMs = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** A port that holds each `render` message for the delay a `RenderDelayCommand` set, before the engine sees it; every message behind a held one waits too, so the order is kept. */
export function withRenderDelay(port: EnginePort, wait = waitMs): EnginePort {
  let delayMs = 0;
  let held = 0;
  let queue: Promise<void> = Promise.resolve();
  return {
    postMessage: (message, options) => port.postMessage(message, options),
    addEventListener(type, listener) {
      port.addEventListener(type, (event) => {
        const { data } = event;
        if (isRenderDelayCommand(data)) {
          delayMs = data.ms;
          return;
        }
        const delay = isObjectWithType(data) && data.type === 'render' ? delayMs : 0;
        if (held === 0 && delay === 0) return listener(event);
        held += 1;
        queue = queue
          .then(() => (delay > 0 ? wait(delay) : undefined))
          .finally(() => {
            held -= 1;
            listener(event);
          });
      });
    },
  };
}
