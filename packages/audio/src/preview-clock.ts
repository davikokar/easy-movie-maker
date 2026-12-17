import type { Micros } from '@moviemaker/core';

import { firstFrameAtOrAfter } from './mix-frames';
import type { MixPreviewHost } from './mix-preview-host';
import type { MixPreviewAnchor } from './mix-protocol';

/** The oldest output timestamp the clock trusts, in ms; a fresher pair arrives every callback. */
const MAX_TIMESTAMP_AGE_MS = 50;
const DEFAULT_HOLD_LIMIT_MS = 2_000;
const MIN_HOLD_LIMIT_MS = 100;
const MAX_HOLD_LIMIT_MS = 10_000;

/** The first output frame at or after timeline time `time` (a non-negative safe integer): the frame `seek` takes. */
export function mixFrameAt(time: Micros): number {
  assertMicros(time, 'time');
  return firstFrameAtOrAfter(time);
}

/** What the clock reads of the audio context; an `AudioContext` is one. */
export interface PreviewClockContext {
  readonly state: AudioContextState;
  readonly sampleRate: number;
  readonly baseLatency: number;
  readonly outputLatency: number;
  getOutputTimestamp(): AudioTimestamp;
}

/** 'audio': the clock follows what the output device plays; 'system': it runs on `now` alone. */
export type PreviewClockMode = 'audio' | 'system';
export type PreviewClockState = 'paused' | 'holding' | 'running' | 'ended';
/** Why the clock left 'audio' for 'system'. */
export type PreviewClockFallback = 'no-anchor' | 'context-not-running' | 'output-stalled';

export interface PreviewClockReading {
  /** The timeline time heard ('audio') or due ('system') at the instant read: in [from, duration], never below an earlier reading of the same run at an earlier or equal instant. */
  readonly t: Micros;
  readonly state: PreviewClockState;
  readonly mode: PreviewClockMode;
}

export interface PreviewClockStats {
  readonly mode: PreviewClockMode;
  /** Falls from 'audio' to 'system' since the clock was created, and the last one's reason. */
  readonly fallbacks: number;
  readonly lastFallback: PreviewClockFallback | null;
  /** Anchors the current run has mapped through. */
  readonly anchorsUsed: number;
  /** The last values read from the context, for the record; null before the first read in 'audio'. */
  readonly lastOutputTimestamp: AudioTimestamp | null;
  readonly baseLatency: number | null;
  readonly outputLatency: number | null;
}

export interface PreviewClockOptions {
  /** The audio to follow; absent: the clock runs in 'system' mode. */
  readonly audio?: {
    readonly context: PreviewClockContext;
    readonly host: Pick<MixPreviewHost, 'anchors'>;
  };
  /** Milliseconds in `performance.now()`'s origin; default `() => performance.now()`. */
  readonly now?: () => number;
  /** How long the clock holds in 'audio' before it runs in 'system': an integer in [100, 10 000]; default 2 000. */
  readonly holdLimitMs?: number;
}

export interface PreviewClock {
  /** Starts a run from `from` to `duration` (safe integers, 0 ≤ from ≤ duration); with audio, call it right after the host's `seek(mixFrameAt(from))` (and `play` when paused): it holds at `from` until that seek's 'start' anchor is heard. */
  start(from: Micros, duration: Micros): void;
  /** Ends the run at the time read now, which it returns; the state becomes 'paused'. */
  stop(): Micros;
  /** The clock at `at` (default `now()`), which may lie ahead of now, such as a picture's display instant. */
  read(at?: number): PreviewClockReading;
  stats(): PreviewClockStats;
}

function assertMicros(value: number, label: string): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${label} must be a non-negative safe integer, got ${value}`);
  }
}

/** The context frame being output at `when`, or null when the pair is zero, missing, or older than the guard at `instant`. */
function heardFrameAt(
  timestamp: AudioTimestamp,
  sampleRate: number,
  when: number,
  instant: number,
): number | null {
  const { contextTime, performanceTime } = timestamp;
  if (contextTime === undefined || performanceTime === undefined) return null;
  if (!Number.isFinite(contextTime) || !Number.isFinite(performanceTime)) return null;
  if (contextTime <= 0 || instant - performanceTime > MAX_TIMESTAMP_AGE_MS) return null;
  // (contextTime + (when − performanceTime) / 1000) × sampleRate, with the products kept exact.
  return contextTime * sampleRate + ((when - performanceTime) * sampleRate) / 1000;
}

/** The time of a (possibly fractional) output frame, rounded down to whole µs. */
function frameToMicros(frame: number): Micros {
  return Math.floor((frame * 125) / 6);
}

export function createPreviewClock(options: PreviewClockOptions = {}): PreviewClock {
  const audio = options.audio;
  const now = options.now ?? (() => performance.now());
  const holdLimitMs = options.holdLimitMs ?? DEFAULT_HOLD_LIMIT_MS;
  if (
    !Number.isInteger(holdLimitMs) ||
    holdLimitMs < MIN_HOLD_LIMIT_MS ||
    holdLimitMs > MAX_HOLD_LIMIT_MS
  ) {
    throw new RangeError(
      `holdLimitMs must be an integer in [${MIN_HOLD_LIMIT_MS}, ${MAX_HOLD_LIMIT_MS}], got ${holdLimitMs}`,
    );
  }

  let mode: PreviewClockMode = audio === undefined ? 'system' : 'audio';
  let active = false;
  let pausedT: Micros = 0;
  let from: Micros = 0;
  let duration: Micros = 0;
  let startFrame = 0;
  // The last reading's time and instant: the floor a later reading may not go below.
  let lastT: Micros = 0;
  let lastInstant = Number.NEGATIVE_INFINITY;
  // 'system' mode runs from `systemT` at `systemStart`.
  let systemStart = 0;
  let systemT: Micros = 0;
  let holdingSince: number | null = null;
  let usedAnchor: MixPreviewAnchor | null = null;
  let fallbacks = 0;
  let lastFallback: PreviewClockFallback | null = null;
  let anchorsUsed = 0;
  let lastOutputTimestamp: AudioTimestamp | null = null;
  let baseLatency: number | null = null;
  let outputLatency: number | null = null;

  function settle(when: number, raw: number): PreviewClockReading {
    let t = Math.min(Math.max(raw, from), duration);
    if (when >= lastInstant) {
      if (t < lastT) t = lastT;
      lastT = t;
      lastInstant = when;
    }
    return { t, state: t >= duration ? 'ended' : 'running', mode };
  }

  function readSystem(when: number): PreviewClockReading {
    return settle(when, systemT + Math.floor((when - systemStart) * 1000));
  }

  function hold(reason: PreviewClockFallback, when: number, instant: number): PreviewClockReading {
    holdingSince ??= instant;
    if (instant - holdingSince < holdLimitMs) return { t: lastT, state: 'holding', mode };
    mode = 'system';
    systemStart = holdingSince + holdLimitMs;
    systemT = lastT;
    holdingSince = null;
    fallbacks += 1;
    lastFallback = reason;
    return readSystem(when);
  }

  function readAudio(
    when: number,
    instant: number,
    context: PreviewClockContext,
    host: Pick<MixPreviewHost, 'anchors'>,
  ): PreviewClockReading {
    if (lastT >= duration && when >= lastInstant) return { t: duration, state: 'ended', mode };

    baseLatency = context.baseLatency;
    outputLatency = context.outputLatency;
    if (context.state !== 'running') return hold('context-not-running', when, instant);
    const timestamp = context.getOutputTimestamp();
    lastOutputTimestamp = timestamp;
    const heard = heardFrameAt(timestamp, context.sampleRate, when, instant);
    if (heard === null) return hold('output-stalled', when, instant);

    const anchors = host.anchors();
    const first = anchors[0];
    if (first === undefined || first.reason !== 'start' || first.position !== startFrame) {
      return hold('no-anchor', when, instant);
    }
    let index = anchors.length - 1;
    while (index >= 0 && anchors[index]!.contextFrame > heard) index -= 1;
    if (index < 0) return hold('no-anchor', when, instant);

    holdingSince = null;
    const anchor = anchors[index]!;
    const next = anchors[index + 1];
    let position = anchor.position + (heard - anchor.contextFrame);
    if (next !== undefined) position = Math.min(position, next.position);
    if (when >= lastInstant && anchor !== usedAnchor) {
      usedAnchor = anchor;
      anchorsUsed += 1;
    }
    return settle(when, frameToMicros(position));
  }

  function read(at?: number): PreviewClockReading {
    if (!active) return { t: pausedT, state: 'paused', mode };
    const instant = now();
    const when = at ?? instant;
    if (mode === 'system' || audio === undefined) return readSystem(when);
    return readAudio(when, instant, audio.context, audio.host);
  }

  return {
    start(newFrom, newDuration) {
      assertMicros(newFrom, 'from');
      assertMicros(newDuration, 'duration');
      if (newFrom > newDuration) {
        throw new RangeError(`from (${newFrom}) is after duration (${newDuration})`);
      }
      const instant = now();
      mode = audio === undefined ? 'system' : 'audio';
      active = true;
      from = newFrom;
      duration = newDuration;
      startFrame = mixFrameAt(newFrom);
      lastT = newFrom;
      lastInstant = Number.NEGATIVE_INFINITY;
      systemStart = instant;
      systemT = newFrom;
      holdingSince = instant;
      usedAnchor = null;
      anchorsUsed = 0;
    },

    stop() {
      if (!active) return pausedT;
      pausedT = read().t;
      active = false;
      return pausedT;
    },

    read,

    stats() {
      return {
        mode,
        fallbacks,
        lastFallback,
        anchorsUsed,
        lastOutputTimestamp,
        baseLatency,
        outputLatency,
      };
    },
  };
}
