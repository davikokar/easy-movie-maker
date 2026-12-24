import { describe, expect, it } from 'vitest';

import {
  PROGRESS_INTERVAL_MS,
  TIME_LEFT_DELAY_MS,
  TIME_LEFT_WINDOW_MS,
  createFrameProgress,
  createProgressThrottle,
} from './progress';

const HOUR_MS = 3_600_000;

interface Pending {
  readonly due: number;
  readonly callback: () => void;
}

// `advance` moves the clock and the timers together; `setClock` moves only the clock, as a person
// setting it does. With `fire: false` no timer ever fires, as in a hidden tab.
function scriptedTimers(options: { readonly fire?: boolean } = {}) {
  let clock = 1_700_000_000_000;
  let elapsed = 0;
  let nextHandle = 1;
  const pending = new Map<number, Pending>();
  return {
    now: () => clock,
    setTimeout(callback: () => void, ms: number): unknown {
      const handle = nextHandle++;
      pending.set(handle, { due: elapsed + ms, callback });
      return handle;
    },
    clearTimeout(handle: unknown): void {
      pending.delete(handle as number);
    },
    advance(ms: number): void {
      const target = elapsed + ms;
      for (;;) {
        const next = [...pending.entries()]
          .filter(([, timer]) => timer.due <= target)
          .sort(([, a], [, b]) => a.due - b.due)[0];
        if (next === undefined || options.fire === false) break;
        const [handle, timer] = next;
        pending.delete(handle);
        clock += timer.due - elapsed;
        elapsed = timer.due;
        timer.callback();
      }
      clock += target - elapsed;
      elapsed = target;
    },
    setClock(value: number): void {
      clock = value;
    },
    pending: () => pending.size,
  };
}

describe('createFrameProgress, the count (PT1)', () => {
  it('starts at 0 of the total', () => {
    const timers = scriptedTimers();
    const progress = createFrameProgress(timers, 90);
    expect(progress.read().frames).toEqual({ done: 0, total: 90 });
    expect(progress.note(0)).toBe(false);
    expect(progress.read().frames).toEqual({ done: 0, total: 90 });
  });

  it('never shows a smaller count or the same one again', () => {
    const timers = scriptedTimers();
    const progress = createFrameProgress(timers, 90);
    expect(progress.note(5)).toBe(true);
    timers.advance(10);
    expect([progress.note(3), progress.note(5), progress.note(4)]).toEqual([false, false, false]);
    expect(progress.read().frames).toEqual({ done: 5, total: 90 });
    expect(progress.note(6)).toBe(true);
    expect(progress.read().frames).toEqual({ done: 6, total: 90 });
  });
});

describe('createProgressThrottle (PT2)', () => {
  function make(timers: ReturnType<typeof scriptedTimers>) {
    const shown: number[] = [];
    const throttle = createProgressThrottle<number>(timers, (value) => shown.push(value));
    return { shown, throttle };
  }

  it('tells three counts within 100 ms as one change, the last, by its timer', () => {
    const timers = scriptedTimers();
    const { shown, throttle } = make(timers);
    throttle.restart();
    timers.advance(10);
    throttle.offer(1);
    timers.advance(10);
    throttle.offer(2);
    timers.advance(10);
    throttle.offer(3);
    expect(shown).toEqual([]);
    timers.advance(PROGRESS_INTERVAL_MS - 30 - 1);
    expect(shown).toEqual([]);
    timers.advance(1);
    expect(shown).toEqual([3]);
    expect(timers.pending()).toBe(0);
  });

  it('shows a held count with the next message when that is earlier than its timer', () => {
    const timers = scriptedTimers({ fire: false });
    const { shown, throttle } = make(timers);
    throttle.restart();
    timers.advance(10);
    throttle.offer(1);
    expect(shown).toEqual([]);
    timers.advance(500);
    throttle.offer(2);
    expect(shown).toEqual([2]);
    expect(timers.pending()).toBe(0);
  });

  it('shows the first value at once and a new status at once, dropping what was held', () => {
    const timers = scriptedTimers();
    const { shown, throttle } = make(timers);
    throttle.offer(1);
    expect(shown).toEqual([1]);
    timers.advance(10);
    throttle.offer(2);
    expect(timers.pending()).toBe(1);
    throttle.restart();
    expect(timers.pending()).toBe(0);
    timers.advance(10);
    throttle.offer(3);
    expect(shown).toEqual([1]);
    timers.advance(PROGRESS_INTERVAL_MS);
    expect(shown).toEqual([1, 3]);
  });

  it('follows the same rule for the fractions of a sound', () => {
    const timers = scriptedTimers();
    const fractions: number[] = [];
    const throttle = createProgressThrottle<number>(timers, (value) => fractions.push(value));
    throttle.restart();
    for (const fraction of [0.1, 0.2, 0.3, 0.4]) {
      timers.advance(20);
      throttle.offer(fraction);
    }
    expect(fractions).toEqual([]);
    timers.advance(PROGRESS_INTERVAL_MS);
    expect(fractions).toEqual([0.4]);
    timers.advance(PROGRESS_INTERVAL_MS);
    throttle.offer(0.5);
    expect(fractions).toEqual([0.4, 0.5]);
  });

  it('holds a count back for 100 ms and no longer after the clock was set back an hour', () => {
    const timers = scriptedTimers();
    const { shown, throttle } = make(timers);
    throttle.restart();
    timers.advance(PROGRESS_INTERVAL_MS);
    timers.setClock(timers.now() - HOUR_MS);
    throttle.offer(5);
    expect(shown).toEqual([]);
    timers.advance(PROGRESS_INTERVAL_MS - 1);
    expect(shown).toEqual([]);
    timers.advance(1);
    expect(shown).toEqual([5]);
  });

  it('stops: nothing held shows and no timer is left', () => {
    const timers = scriptedTimers();
    const { shown, throttle } = make(timers);
    throttle.restart();
    throttle.offer(1);
    throttle.stop();
    timers.advance(PROGRESS_INTERVAL_MS * 3);
    expect(shown).toEqual([]);
    expect(timers.pending()).toBe(0);
  });
});

describe('createFrameProgress, the time left (PT3)', () => {
  it('is the frames left over the speed of the counts, 95 s at 10 frames a second', () => {
    const timers = scriptedTimers();
    const progress = createFrameProgress(timers, 1000);
    for (let i = 1; i <= 50; i += 1) {
      timers.advance(100);
      progress.note(i);
    }
    expect(progress.read()).toEqual({ frames: { done: 50, total: 1000 }, timeLeft: 95_000_000 });
  });

  it('forgets a slow start after 10 s: 10 frames a second for 16 s after a 4 s wait', () => {
    const timers = scriptedTimers();
    const progress = createFrameProgress(timers, 1000);
    timers.advance(4_000);
    progress.note(1);
    for (let i = 1; i <= 160; i += 1) {
      timers.advance(100);
      progress.note(1 + i);
    }
    // Counts from t = 10 s on: 61 at 10 s, 161 at 20 s, so 10 a second; 839 frames are left.
    expect(progress.read().timeLeft).toBe(83_900_000);
    expect(TIME_LEFT_WINDOW_MS).toBe(10_000);
  });

  it('is a whole number of microseconds', () => {
    const timers = scriptedTimers();
    const progress = createFrameProgress(timers, 1000);
    timers.advance(TIME_LEFT_DELAY_MS);
    progress.note(7);
    const { timeLeft } = progress.read();
    // 993 frames at 7 in 3 s: 425 571 428.57 µs.
    expect(timeLeft).toBe(425_571_429);
    expect(Number.isInteger(timeLeft)).toBe(true);
  });
});

describe('createFrameProgress, no time left (PT4)', () => {
  function steady(
    timers: ReturnType<typeof scriptedTimers>,
    progress: ReturnType<typeof createFrameProgress>,
    from: number,
    to: number,
  ) {
    for (let i = from; i <= to; i += 1) {
      timers.advance(100);
      progress.note(i);
    }
  }

  it('has none in the first 3 s and one from the 3 s on', () => {
    const timers = scriptedTimers();
    const progress = createFrameProgress(timers, 1000);
    steady(timers, progress, 1, 29);
    expect(progress.read().timeLeft).toBeUndefined();
    timers.advance(100);
    progress.note(30);
    expect(progress.read().timeLeft).toBeDefined();
  });

  it('has none when no frame was done for 10 s', () => {
    const timers = scriptedTimers();
    const progress = createFrameProgress(timers, 1000);
    steady(timers, progress, 1, 50);
    timers.advance(TIME_LEFT_WINDOW_MS - 100);
    expect(progress.read().timeLeft).toBeDefined();
    timers.advance(100);
    expect(progress.read().timeLeft).toBeUndefined();
  });

  it('has none after the clock went back an hour, and forgets the counts noted so far', () => {
    const timers = scriptedTimers();
    const progress = createFrameProgress(timers, 1000);
    steady(timers, progress, 1, 50);
    expect(progress.read().timeLeft).toBeDefined();
    timers.setClock(timers.now() - HOUR_MS);
    expect(progress.read().timeLeft).toBeUndefined();
    expect(progress.read().frames.done).toBe(50);
  });

  it('has a time again 3 s after the clock went back', () => {
    const timers = scriptedTimers();
    const progress = createFrameProgress(timers, 1000);
    steady(timers, progress, 1, 50);
    timers.setClock(timers.now() - HOUR_MS);
    expect(progress.read().timeLeft).toBeUndefined();
    steady(timers, progress, 51, 79);
    expect(progress.read().timeLeft).toBeUndefined();
    steady(timers, progress, 80, 80);
    expect(progress.read().timeLeft).toBe(Math.round((920 * 3_000 * 1000) / 30));
  });
});
