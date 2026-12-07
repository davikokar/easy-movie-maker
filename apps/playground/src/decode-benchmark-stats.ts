/** Latencies at or under this are taken to be answered from the cache. */
export const CACHE_HIT_MS = 1;

export interface LatencySummary {
  readonly samples: number;
  readonly medianMs: number;
  readonly p95Ms: number;
  readonly meanMs: number;
  /** The smallest and largest of the repetitions' own medians. */
  readonly repMedianMs: readonly [number, number];
  /** Share of the requests answered in at most `CACHE_HIT_MS`, 0 to 100. */
  readonly hitPercent: number;
}

/** The value at or below which `fraction` of the sorted values lie (nearest rank). */
export function percentile(sorted: readonly number[], fraction: number): number {
  if (sorted.length === 0) return Number.NaN;
  const rank = Math.max(1, Math.ceil(fraction * sorted.length));
  return sorted[Math.min(rank, sorted.length) - 1] as number;
}

const sortedCopy = (values: readonly number[]): number[] => [...values].sort((a, b) => a - b);

/** One list of latencies, in milliseconds, per repetition. */
export function summarizeLatencies(repetitions: readonly (readonly number[])[]): LatencySummary {
  const all = sortedCopy(repetitions.flat());
  const medians = repetitions.map((latencies) => percentile(sortedCopy(latencies), 0.5));
  const hits = all.filter((latency) => latency <= CACHE_HIT_MS).length;
  return {
    samples: all.length,
    medianMs: percentile(all, 0.5),
    p95Ms: percentile(all, 0.95),
    meanMs: all.length === 0 ? Number.NaN : all.reduce((sum, value) => sum + value, 0) / all.length,
    repMedianMs: [Math.min(...medians), Math.max(...medians)],
    hitPercent: all.length === 0 ? Number.NaN : (100 * hits) / all.length,
  };
}

/** A request that outlived the guard, which is longer than the source's own timeout: the source did not settle it. */
export class BenchStallError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BenchStallError';
  }
}

/** `promise`'s outcome, or a `BenchStallError` with `describe()`'s text when it has not settled within `ms`. */
export async function settleWithin<T>(
  promise: Promise<T>,
  ms: number,
  describe: () => string,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const stalled = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new BenchStallError(describe())), ms);
  });
  try {
    return await Promise.race([promise, stalled]);
  } finally {
    clearTimeout(timer);
  }
}
