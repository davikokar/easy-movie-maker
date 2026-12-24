import type { Micros } from '@moviemaker/core';

import type { SessionTimers } from '../session/session';

/** PT2: progress changes the state at most once in this time. */
export const PROGRESS_INTERVAL_MS = 100;
/** PT4: no time left in the first of these milliseconds of encoding. */
export const TIME_LEFT_DELAY_MS = 3_000;
/** PT3: the speed is measured over the counts of this many milliseconds. */
export const TIME_LEFT_WINDOW_MS = 10_000;

export interface ProgressThrottle<T> {
  /** Shows `value` now if the interval has passed since the last showing, else holds it (the latest
   *  held value replaces an earlier one) and shows it by a timer at the end of the interval. */
  offer(value: T): void;
  /** The state was shown by other means just now (a new status): drops what is held and starts the
   *  interval from now. */
  restart(): void;
  /** Drops what is held and stops the timer. */
  stop(): void;
}

export function createProgressThrottle<T>(
  timers: SessionTimers,
  show: (value: T) => void,
  intervalMs: number = PROGRESS_INTERVAL_MS,
): ProgressThrottle<T> {
  let shownAt: number | undefined;
  let handle: unknown;
  let held: { readonly value: T } | undefined;

  function drop(): void {
    if (handle !== undefined) timers.clearTimeout(handle);
    handle = undefined;
    held = undefined;
  }

  function showNow(value: T): void {
    drop();
    shownAt = timers.now();
    show(value);
  }

  return {
    offer(value) {
      const now = timers.now();
      // A clock set back starts the interval again from now.
      if (shownAt !== undefined && now < shownAt) shownAt = now;
      const elapsed = shownAt === undefined ? intervalMs : now - shownAt;
      if (elapsed >= intervalMs) {
        showNow(value);
        return;
      }
      held = { value };
      if (handle === undefined) {
        handle = timers.setTimeout(() => {
          handle = undefined;
          const pending = held;
          held = undefined;
          if (pending !== undefined) showNow(pending.value);
        }, intervalMs - elapsed);
      }
    },
    restart() {
      drop();
      shownAt = timers.now();
    },
    stop: drop,
  };
}

export interface FrameProgress {
  /** Notes that the encoder has accepted `done` frames. A count that is not above the last one is
   *  dropped (PT1). Answers whether the count changed. */
  note(done: number): boolean;
  /** The state's `frames` and `timeLeft`, as of now; `timeLeft` is not kept up by a timer (PT3). */
  read(): {
    readonly frames: { readonly done: number; readonly total: number };
    readonly timeLeft: Micros | undefined;
  };
}

interface Count {
  readonly at: number;
  readonly done: number;
}

/** Starts at 0 of `total`, now: the moment `encoding` starts. */
export function createFrameProgress(
  timers: Pick<SessionTimers, 'now'>,
  total: number,
): FrameProgress {
  let startedAt = timers.now();
  let seenAt = startedAt;
  let done = 0;
  let counts: Count[] = [{ at: startedAt, done: 0 }];

  // A clock set back: what was noted is forgotten and the delay starts from now (PT4).
  function forgetIfClockWentBack(now: number): void {
    const wentBack = now < seenAt;
    seenAt = now;
    if (!wentBack) return;
    startedAt = now;
    counts = [{ at: now, done }];
  }

  function dropOld(now: number): void {
    const from = now - TIME_LEFT_WINDOW_MS;
    let old = 0;
    while (old < counts.length && counts[old]!.at < from) old += 1;
    if (old > 0) counts = counts.slice(old);
  }

  return {
    note(count) {
      const now = timers.now();
      forgetIfClockWentBack(now);
      if (count <= done) return false;
      done = count;
      counts.push({ at: now, done });
      dropOld(now);
      return true;
    },
    read() {
      const now = timers.now();
      forgetIfClockWentBack(now);
      dropOld(now);
      const frames = { done, total };
      if (now - startedAt < TIME_LEFT_DELAY_MS) return { frames, timeLeft: undefined };
      const oldest = counts[0];
      const newest = counts.at(-1);
      if (oldest === undefined || newest === undefined) return { frames, timeLeft: undefined };
      const doneSince = newest.done - oldest.done;
      const elapsed = newest.at - oldest.at;
      if (doneSince <= 0 || elapsed <= 0) return { frames, timeLeft: undefined };
      const remaining = Math.max(0, total - done);
      return { frames, timeLeft: Math.round((remaining * elapsed * 1000) / doneSince) };
    },
  };
}
