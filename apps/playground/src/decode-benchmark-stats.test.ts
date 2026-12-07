import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  BenchStallError,
  CACHE_HIT_MS,
  percentile,
  settleWithin,
  summarizeLatencies,
} from './decode-benchmark-stats';

describe('decode benchmark statistics', () => {
  it('takes the nearest rank for a percentile', () => {
    const sorted = Array.from({ length: 20 }, (_, index) => index + 1);
    expect(percentile(sorted, 0.5)).toBe(10);
    expect(percentile(sorted, 0.95)).toBe(19);
    expect(percentile(sorted, 1)).toBe(20);
    expect(percentile(sorted, 0)).toBe(1);
    expect(percentile([], 0.5)).toBeNaN();
  });

  it('pools the repetitions and keeps the range of their medians', () => {
    const summary = summarizeLatencies([
      [5, 1, 3],
      [20, 10, 30],
    ]);
    expect(summary.samples).toBe(6);
    expect(summary.medianMs).toBe(5);
    expect(summary.p95Ms).toBe(30);
    expect(summary.meanMs).toBeCloseTo(69 / 6);
    expect(summary.repMedianMs).toEqual([3, 20]);
  });

  it('counts a latency of exactly the hit limit as a hit', () => {
    const summary = summarizeLatencies([[0.2, CACHE_HIT_MS, CACHE_HIT_MS + 0.01, 40]]);
    expect(summary.hitPercent).toBe(50);
  });

  it('gives NaN for no requests at all', () => {
    const summary = summarizeLatencies([[]]);
    expect(summary.samples).toBe(0);
    expect(summary.hitPercent).toBeNaN();
    expect(summary.meanMs).toBeNaN();
  });
});

describe('the stall guard', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('passes on the outcome of a promise that settles in time, and clears its timer', async () => {
    vi.useFakeTimers();
    await expect(settleWithin(Promise.resolve(7), 100, () => 'late')).resolves.toBe(7);
    await expect(settleWithin(Promise.reject(new Error('no')), 100, () => 'late')).rejects.toThrow(
      'no',
    );
    expect(vi.getTimerCount()).toBe(0);
  });

  it('rejects with the description when the promise never settles', async () => {
    vi.useFakeTimers();
    const guarded = settleWithin(new Promise<number>(() => undefined), 100, () => 'request 4');
    const outcome = expect(guarded).rejects.toThrow(BenchStallError);
    await vi.advanceTimersByTimeAsync(100);
    await outcome;
    await expect(guarded).rejects.toThrow('request 4');
  });
});
