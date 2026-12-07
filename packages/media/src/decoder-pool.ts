import { FrameRequestError } from './frame-request-error';

export interface PoolSlot {
  /** Releases everything the slot holds; idempotent and never throws. */
  dispose(): void;
}

export interface DecoderPoolOptions {
  readonly maxDecoders: number;
  /** From the call to `run`, queue time included. */
  readonly requestTimeoutMs: number;
}

export interface PoolRequest<S extends PoolSlot, T> {
  /** Slots of one key are one asset's. */
  readonly key: string;
  readonly signal?: AbortSignal;
  /** Builds a slot for a free place; `signal` aborts when the request ends before the slot is ready. */
  open(signal: AbortSignal): S | Promise<S>;
  /** Runs on the slot alone; `signal` aborts on the caller's abort, the timeout, and disposal. */
  work(slot: S, signal: AbortSignal): Promise<T>;
  /** Picks among several idle slots of the key; the highest wins. */
  prefer?(slot: S): number;
  /** Takes a result that arrives after its request settled, which nobody else owns. */
  discard?(late: T): void;
}

export interface DecoderPoolStats {
  readonly slots: number;
  readonly busy: number;
  readonly queued: number;
}

export interface DecoderPool<S extends PoolSlot> {
  /** Resolves with `work`'s result, or rejects with a `FrameRequestError` or `work`'s own error. */
  run<T>(request: PoolRequest<S, T>): Promise<T>;
  stats(): DecoderPoolStats;
  /** Rejects every request as aborted and disposes every slot; idempotent. */
  dispose(): void;
}

interface Entry<S> {
  readonly key: string;
  slot: S | undefined;
  busy: boolean;
  lastUsed: number;
  closed: boolean;
}

interface Job<S extends PoolSlot> {
  readonly request: PoolRequest<S, unknown>;
  readonly controller: AbortController;
  readonly resolve: (value: unknown) => void;
  readonly reject: (error: unknown) => void;
  timer: ReturnType<typeof setTimeout> | undefined;
  removeAbortListener: () => void;
  entry: Entry<S> | undefined;
  settled: boolean;
}

type Outcome =
  { readonly ok: true; readonly value: unknown } | { readonly ok: false; readonly error: unknown };

/** At most `maxDecoders` slots, one request each at a time; the least recently used idle slot makes room. */
export function createDecoderPool<S extends PoolSlot>(options: DecoderPoolOptions): DecoderPool<S> {
  const { maxDecoders, requestTimeoutMs } = options;
  if (!Number.isInteger(maxDecoders) || maxDecoders < 1) {
    throw new RangeError(`maxDecoders must be a positive integer, not ${String(maxDecoders)}.`);
  }
  if (!(requestTimeoutMs > 0)) {
    throw new RangeError(`requestTimeoutMs must be positive, not ${String(requestTimeoutMs)}.`);
  }

  const entries = new Set<Entry<S>>();
  const queue: Job<S>[] = [];
  const running = new Set<Job<S>>();
  let tick = 0;
  let disposed = false;

  function fail(job: Job<S>, error: unknown): void {
    if (job.settled) return;
    job.settled = true;
    job.reject(error);
    job.controller.abort(error);
  }

  function finalize(job: Job<S>): void {
    clearTimeout(job.timer);
    job.timer = undefined;
    job.removeAbortListener();
    running.delete(job);
  }

  function tearDown(entry: Entry<S>): void {
    entry.closed = true;
    entries.delete(entry);
    const { slot } = entry;
    entry.slot = undefined;
    slot?.dispose();
  }

  function removeFromQueue(job: Job<S>): boolean {
    const index = queue.indexOf(job);
    if (index < 0) return false;
    queue.splice(index, 1);
    return true;
  }

  function pickIdle(job: Job<S>): Entry<S> | undefined {
    const prefer = job.request.prefer;
    let best: Entry<S> | undefined;
    let bestScore = Number.NEGATIVE_INFINITY;
    for (const entry of entries) {
      if (entry.busy || entry.key !== job.request.key || !entry.slot) continue;
      const score = prefer ? prefer(entry.slot) : 0;
      if (!best || score > bestScore || (score === bestScore && entry.lastUsed > best.lastUsed)) {
        best = entry;
        bestScore = score;
      }
    }
    return best;
  }

  function leastRecentlyUsedIdle(): Entry<S> | undefined {
    let oldest: Entry<S> | undefined;
    for (const entry of entries) {
      if (!entry.busy && (!oldest || entry.lastUsed < oldest.lastUsed)) oldest = entry;
    }
    return oldest;
  }

  function newEntry(key: string): Entry<S> {
    const entry: Entry<S> = { key, slot: undefined, busy: true, lastUsed: 0, closed: false };
    entries.add(entry);
    return entry;
  }

  function acquire(job: Job<S>): Entry<S> | undefined {
    const idle = pickIdle(job);
    if (idle) return idle;
    if (entries.size < maxDecoders) return newEntry(job.request.key);
    const victim = leastRecentlyUsedIdle();
    if (!victim) return undefined;
    tearDown(victim);
    return newEntry(job.request.key);
  }

  function release(entry: Entry<S>): void {
    if (entry.closed) return;
    entry.busy = false;
    entry.lastUsed = ++tick;
  }

  function afterWork(job: Job<S>, entry: Entry<S>, outcome: Outcome): void {
    finalize(job);
    if (outcome.ok) {
      if (job.settled) {
        job.request.discard?.(outcome.value);
      } else {
        job.settled = true;
        job.resolve(outcome.value);
      }
      release(entry);
    } else if (outcome.error instanceof FrameRequestError && outcome.error.code === 'aborted') {
      fail(job, outcome.error);
      release(entry);
    } else {
      // A slot that failed mid-request may be half-way through a decode; a fresh one is cheaper than doubt.
      fail(job, outcome.error);
      tearDown(entry);
    }
    schedule();
  }

  async function execute(job: Job<S>, entry: Entry<S>): Promise<void> {
    const { signal } = job.controller;
    let outcome: Outcome;
    try {
      if (!entry.slot) {
        const opened = await job.request.open(signal);
        if (entry.closed) {
          opened.dispose();
          return;
        }
        entry.slot = opened;
      }
      outcome = job.settled
        ? { ok: false, error: new FrameRequestError('aborted', 'The request was aborted.') }
        : { ok: true, value: await job.request.work(entry.slot, signal) };
    } catch (error) {
      outcome = { ok: false, error };
    }
    if (!entry.closed) afterWork(job, entry, outcome);
    else if (outcome.ok && job.settled) job.request.discard?.(outcome.value);
  }

  function start(job: Job<S>, entry: Entry<S>): void {
    job.entry = entry;
    entry.busy = true;
    entry.lastUsed = ++tick;
    running.add(job);
    void execute(job, entry);
  }

  function schedule(): void {
    while (!disposed && queue.length > 0) {
      const job = queue[0];
      if (!job) return;
      const entry = acquire(job);
      if (!entry) return;
      queue.shift();
      start(job, entry);
    }
  }

  function onTimeout(job: Job<S>): void {
    job.timer = undefined;
    fail(
      job,
      new FrameRequestError(
        'timeout',
        `The request did not settle within ${String(requestTimeoutMs)} ms.`,
      ),
    );
    removeFromQueue(job);
    const { entry } = job;
    finalize(job);
    if (entry && !entry.closed) tearDown(entry);
    schedule();
  }

  return {
    run<T>(request: PoolRequest<S, T>): Promise<T> {
      if (disposed || request.signal?.aborted) {
        return Promise.reject(new FrameRequestError('aborted', 'The request was aborted.'));
      }
      return new Promise<T>((resolve, reject) => {
        const job: Job<S> = {
          request,
          controller: new AbortController(),
          resolve: resolve as (value: unknown) => void,
          reject,
          timer: undefined,
          removeAbortListener: () => undefined,
          entry: undefined,
          settled: false,
        };
        const onAbort = (): void => {
          fail(job, new FrameRequestError('aborted', 'The request was aborted.'));
          if (removeFromQueue(job)) finalize(job);
        };
        request.signal?.addEventListener('abort', onAbort, { once: true });
        job.removeAbortListener = () => request.signal?.removeEventListener('abort', onAbort);
        job.timer = setTimeout(() => onTimeout(job), requestTimeoutMs);
        queue.push(job);
        schedule();
      });
    },
    stats() {
      let busy = 0;
      for (const entry of entries) if (entry.busy) busy += 1;
      return { slots: entries.size, busy, queued: queue.length };
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      const error = new FrameRequestError('aborted', 'The decoder pool was disposed.');
      for (const job of [...queue, ...running]) {
        fail(job, error);
        finalize(job);
      }
      queue.length = 0;
      for (const entry of [...entries]) tearDown(entry);
    },
  };
}
