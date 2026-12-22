import type { PreviewClock, PreviewClockReading } from '@moviemaker/audio';
import type { Micros } from '@moviemaker/core';
import type { HostMessage, WorkerMessage } from '@moviemaker/engine';

/** A frame answered more than this after its time was heard is late (architecture §15's A/V criterion). */
export const PLAYBACK_LATE_AFTER_US: Micros = 45_000;
/** How many round trips and animation-frame intervals the lead is taken from. */
export const LEAD_WINDOW = 8;
/** One animation frame at 60 Hz, in milliseconds. */
export const DEFAULT_FRAME_INTERVAL_MS = 16.7;

/** The median; for an even count, the mean of the two in the middle. */
export function median(values: readonly number[]): number {
  if (values.length === 0) throw new RangeError('the median of no values');
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2 === 1 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
}

/** Where a run starts when asked to play from `t`: from the start once the movie has ended. */
export function playbackStartTime(t: Micros, duration: Micros): Micros {
  return t >= duration ? 0 : t;
}

export type RenderClock = Pick<PreviewClock, 'read'>;

export type RenderTick =
  | { readonly action: 'render'; readonly t: Micros }
  /** A render is in flight, so nothing is posted. */
  | { readonly action: 'wait' }
  /** The clock has nothing new to draw: its time for the display instant is the last one posted, or before it. */
  | { readonly action: 'hold' }
  /** The clock has reached the end of the movie. */
  | { readonly action: 'ended' };

/** What `request` did with a time asked for while paused or scrubbing. */
export type RenderRequest =
  | { readonly action: 'render'; readonly t: Micros }
  /** A render is in flight: the request is kept as the single pending one, replacing an earlier one. */
  | { readonly action: 'pending' };

/** What an answer lets the driver post next. */
export type RenderNext =
  { readonly action: 'render'; readonly t: Micros } | { readonly action: 'none' };

/** The render path's counters, since the driver was made. */
export interface PlaybackCounters {
  readonly posted: number;
  readonly answered: number;
  /** Answers that were `frame-skipped`. */
  readonly skipped: number;
  readonly late: number;
  /** The largest lateness of an answered frame in µs, never below 0. */
  readonly maxLatenessUs: number;
  /** The last answered frame's lateness in µs (negative when it came early); null before one. */
  readonly lastLatenessUs: number | null;
  /** Frames not posted because one was in flight while playing: the frames dropped. */
  readonly waits: number;
  /** Requests replaced, unposted, by a later one while one was in flight (scrub, paused edits). */
  readonly replaced: number;
  readonly holds: number;
  /** Frames that found the clock already past the time to ask for, and posted nothing. */
  readonly behindClock: number;
  /** The estimate of how long after a post its picture is seen, in milliseconds; null before an answer. */
  readonly leadMs: number | null;
}

export interface RenderDriverCounters extends PlaybackCounters {
  readonly ticks: number;
}

/** Sees what a frame read and what an answer judged, for the playground's flash log. */
export interface RenderObserver {
  /** The clock, running, read `t` for the display instant `instant`. */
  clockRead?(instant: number, t: Micros): void;
  /** A frame posted while the clock ran was answered at `at`, with the frame interval estimated then. */
  frameAnswered?(at: number, t: Micros, intervalMs: number): void;
}

export interface RenderDriverOptions {
  /** Milliseconds in `performance.now()`'s origin. */
  readonly now: () => number;
  readonly observer?: RenderObserver;
}

export interface RenderDriver {
  /** Begins a run on `clock`; a render still in flight from before is waited for and not judged. */
  restart(clock: RenderClock): void;
  /** One animation frame of a run, whose timestamp is `frameTime`: the render to post, if any. */
  tick(frameTime: number): RenderTick;
  /** A picture wanted at `t` while paused or scrubbing: posted at once if nothing is in flight, else the single pending request. */
  request(t: Micros): RenderRequest;
  /** A new plan was posted to the engine: a picture of the same time is a new picture. */
  planPosted(): void;
  /** The render in flight was answered; the pending request, if it still stands, is to be posted. */
  answered(skipped: boolean): RenderNext;
  /** The engine is gone: nothing is in flight or pending. */
  abandon(): void;
  /** The estimate of how long after a post its picture is seen, in milliseconds. */
  leadMs(): number;
  counters(): RenderDriverCounters;
}

interface InFlight {
  readonly t: Micros;
  readonly at: number;
  /** Posted by a frame of a run, so judged late; a request is not. */
  readonly run: boolean;
  /** The clock was running, not holding, when it was posted. */
  readonly running: boolean;
  readonly stale: boolean;
  /** How many plans had been posted when this render was. */
  readonly plans: number;
}

export function createRenderDriver(options: RenderDriverOptions): RenderDriver {
  const { now, observer } = options;
  let clock: RenderClock | undefined;
  let inFlight: InFlight | undefined;
  let pending: Micros | undefined;
  let plans = 0;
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
  let replaced = 0;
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

  const running = (): RenderClock => {
    if (clock === undefined) throw new Error('the render driver has no run');
    return clock;
  };

  const postRequest = (t: Micros): { readonly action: 'render'; readonly t: Micros } => {
    inFlight = { t, at: now(), run: false, running: false, stale: false, plans };
    posted += 1;
    return { action: 'render', t };
  };

  return {
    restart(newClock) {
      clock = newClock;
      if (inFlight !== undefined) inFlight = { ...inFlight, stale: true };
      pending = undefined;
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
      if (reading.state === 'running') observer?.clockRead?.(shownAt, reading.t);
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
      inFlight = {
        t: reading.t,
        at,
        run: true,
        running: reading.state === 'running',
        stale: false,
        plans,
      };
      lastPostedT = reading.t;
      latestPostedT = reading.t;
      posted += 1;
      return { action: 'render', t: reading.t };
    },

    request(t) {
      if (inFlight === undefined) return postRequest(t);
      if (pending !== undefined) replaced += 1;
      pending = t;
      return { action: 'pending' };
    },

    planPosted() {
      plans += 1;
    },

    answered(skipped) {
      const flight = inFlight;
      if (flight === undefined) return { action: 'none' };
      inFlight = undefined;
      const at = now();
      answeredCount += 1;
      if (skipped) {
        skippedCount += 1;
        lastPostedT = undefined;
      }
      if (!flight.stale) {
        roundTrips = keepLast(roundTrips, at - flight.at);
        if (!skipped && flight.run) {
          const lateness = running().read(at).t - flight.t;
          lastLateness = lateness;
          if (lateness > PLAYBACK_LATE_AFTER_US) late += 1;
          maxLateness = Math.max(maxLateness, lateness);
          // A frame drawn while the clock held is on screen long before its beep is heard.
          if (flight.running) observer?.frameAnswered?.(at, flight.t, frameIntervalMs());
        }
      }

      const next = pending;
      pending = undefined;
      if (next === undefined) return { action: 'none' };
      // The picture just drawn from the current plan is not drawn again; after a skip, or a new plan, it is.
      if (!skipped && next === flight.t && plans === flight.plans) return { action: 'none' };
      return postRequest(next);
    },

    abandon() {
      inFlight = undefined;
      pending = undefined;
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
      replaced,
      holds,
      behindClock: behind,
      leadMs: roundTrips.length === 0 ? null : leadMs(),
    }),
  };
}

/** What the sender posts through: the engine port's two members it uses (`PlaybackEnginePort`). */
export interface RenderSink {
  postMessage(message: Extract<HostMessage, { type: 'render' }>): void;
  nextRequestId(): number;
}

export type RenderAnswer = Extract<WorkerMessage, { type: 'frame-ready' | 'frame-skipped' }>;

/** The driver's renders as engine messages, each with an ID the sink gave. */
export interface RenderSender {
  /** One animation frame of a run: posts the render the driver asks for. */
  frame(frameTime: number): RenderTick;
  /** A picture wanted at `t` while paused or scrubbing. */
  request(t: Micros): void;
  /** The engine's answer: false, and nothing changes, when its ID is not the render in flight (a capture's, or an earlier one's). */
  answer(message: RenderAnswer): boolean;
  /** The engine is gone: the render in flight and the pending request are forgotten. */
  abandon(): void;
}

export function createRenderSender(driver: RenderDriver, sink: RenderSink): RenderSender {
  let flightId: number | undefined;

  const post = (t: Micros): void => {
    const requestId = sink.nextRequestId();
    flightId = requestId;
    sink.postMessage({ type: 'render', requestId, t });
  };

  return {
    frame(frameTime) {
      const tick = driver.tick(frameTime);
      if (tick.action === 'render') post(tick.t);
      return tick;
    },

    request(t) {
      const request = driver.request(t);
      if (request.action === 'render') post(request.t);
    },

    answer(message) {
      if (flightId === undefined || message.requestId !== flightId) return false;
      flightId = undefined;
      const next = driver.answered(message.type === 'frame-skipped');
      if (next.action === 'render') post(next.t);
      return true;
    },

    abandon() {
      flightId = undefined;
      driver.abandon();
    },
  };
}
