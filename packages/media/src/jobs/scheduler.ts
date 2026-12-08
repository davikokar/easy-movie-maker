export type JobPriority = 'user' | 'normal' | 'background';

/** Provisional; Phase 9 stage 9.5 measures it on devices. */
export const DEFAULT_SCHEDULER_CONCURRENCY = 2;

/** A job's progress reaches its callers at most this often. */
export const PROGRESS_INTERVAL_MS = 100;

/** A job throws this to fail with a code of its own; any other throw fails as `failed`. */
export class JobFailure extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'JobFailure';
    this.code = code;
  }
}

export type SchedulerOutcome<T> =
  | { readonly status: 'done'; readonly output: T }
  | { readonly status: 'failed'; readonly code: string; readonly message: string }
  | { readonly status: 'cancelled' };

export interface SchedulerTimers {
  now(): number;
  setTimeout(callback: () => void, delayMs: number): unknown;
  clearTimeout(handle: unknown): void;
}

export interface SchedulerOptions {
  /** An integer of at least 1. */
  readonly concurrency?: number;
  readonly timers?: SchedulerTimers;
}

export interface SubmitOptions<T> {
  /** `report` takes a fraction of 0 to 1; `signal` aborts on cancellation, timeout, and disposal. */
  run(signal: AbortSignal, report: (fraction: number) => void): Promise<T>;
  /** Default `normal`. */
  readonly priority?: JobPriority;
  /** Submissions with one key, while the job is queued or running, share one run. */
  readonly key?: string;
  /** From the job's start; fails the job as `job-timeout`. */
  readonly timeoutMs?: number;
  readonly onProgress?: (fraction: number) => void;
}

export interface SchedulerJob<T> {
  /** Settles exactly once and never rejects. */
  readonly outcome: Promise<SchedulerOutcome<T>>;
  setPriority(priority: JobPriority): void;
  /** The job is aborted once no caller wants it; the last caller's outcome then waits for the run to settle. */
  cancel(): void;
}

export interface SchedulerStats {
  readonly queued: number;
  readonly running: number;
  readonly keys: number;
  readonly timers: number;
}

export interface JobScheduler {
  submit<T>(options: SubmitOptions<T>): SchedulerJob<T>;
  stats(): SchedulerStats;
  /** Cancels and settles every job and clears every timer; idempotent. */
  dispose(): void;
}

const RANK: Readonly<Record<JobPriority, number>> = { user: 0, normal: 1, background: 2 };

const DEFAULT_TIMERS: SchedulerTimers = {
  now: () => Date.now(),
  setTimeout: (callback, delayMs) => setTimeout(callback, delayMs),
  clearTimeout: (handle) => {
    clearTimeout(handle as ReturnType<typeof setTimeout>);
  },
};

interface Caller<T> {
  readonly resolve: (outcome: SchedulerOutcome<T>) => void;
  readonly onProgress: ((fraction: number) => void) | undefined;
  priority: JobPriority;
  // 'cancelling' is the last caller of a running job, waiting for the run to settle.
  state: 'live' | 'cancelling' | 'settled';
}

interface Job<T> {
  readonly key: string | undefined;
  readonly run: SubmitOptions<T>['run'];
  readonly timeoutMs: number | undefined;
  readonly seq: number;
  readonly callers: Caller<T>[];
  readonly controller: AbortController;
  state: 'queued' | 'running' | 'finished';
  aborting: boolean;
  timeoutTimer: unknown;
  progressTimer: unknown;
  reported: number;
  lastEmitAt: number;
}

const CANCELLED = { status: 'cancelled' } as const;

function failureOf(error: unknown): SchedulerOutcome<never> {
  if (error instanceof JobFailure) {
    return { status: 'failed', code: error.code, message: error.message };
  }
  const message = error instanceof Error ? error.message : String(error);
  return { status: 'failed', code: 'failed', message };
}

export function createJobScheduler(options: SchedulerOptions = {}): JobScheduler {
  const concurrency = options.concurrency ?? DEFAULT_SCHEDULER_CONCURRENCY;
  if (!Number.isInteger(concurrency) || concurrency < 1) {
    throw new RangeError(`concurrency must be an integer of at least 1, not ${concurrency}`);
  }
  const timers = options.timers ?? DEFAULT_TIMERS;

  const queue: Job<unknown>[] = [];
  const running = new Set<Job<unknown>>();
  const byKey = new Map<string, Job<unknown>>();
  const openTimers = new Set<unknown>();
  let nextSeq = 0;
  let pumping = false;
  let disposed = false;

  function startTimer(delayMs: number, callback: () => void): unknown {
    const handle = timers.setTimeout(() => {
      openTimers.delete(handle);
      callback();
    }, delayMs);
    openTimers.add(handle);
    return handle;
  }

  function stopTimer(handle: unknown): void {
    if (handle === undefined) return;
    openTimers.delete(handle);
    timers.clearTimeout(handle);
  }

  function dropKey(job: Job<unknown>): void {
    if (job.key !== undefined && byKey.get(job.key) === job) byKey.delete(job.key);
  }

  function jobRank(job: Job<unknown>): number {
    let best = Infinity;
    for (const caller of job.callers) {
      if (caller.state === 'live') best = Math.min(best, RANK[caller.priority]);
    }
    return best;
  }

  function takeNext(): Job<unknown> | undefined {
    let bestIndex = -1;
    let bestRank = Infinity;
    let bestSeq = Infinity;
    queue.forEach((job, index) => {
      const rank = jobRank(job);
      if (rank < bestRank || (rank === bestRank && job.seq < bestSeq)) {
        bestIndex = index;
        bestRank = rank;
        bestSeq = job.seq;
      }
    });
    if (bestIndex < 0) return undefined;
    return queue.splice(bestIndex, 1)[0];
  }

  function deliverProgress(job: Job<unknown>, fraction: number): void {
    for (const caller of job.callers) {
      if (caller.state !== 'live' || caller.onProgress === undefined) continue;
      try {
        caller.onProgress(fraction);
      } catch {
        // A throwing listener must not stop the job or the scheduler.
      }
    }
  }

  function emitProgress(job: Job<unknown>): void {
    stopTimer(job.progressTimer);
    job.progressTimer = undefined;
    if (job.state !== 'running' || job.aborting) return;
    job.lastEmitAt = timers.now();
    deliverProgress(job, job.reported);
  }

  function report(job: Job<unknown>, fraction: number): void {
    if (job.state !== 'running' || job.aborting) return;
    if (!(fraction >= 0)) return;
    const clamped = Math.min(fraction, 1);
    if (clamped <= job.reported) return;
    job.reported = clamped;
    const waited = timers.now() - job.lastEmitAt;
    if (waited >= PROGRESS_INTERVAL_MS) {
      emitProgress(job);
    } else if (job.progressTimer === undefined) {
      const delay = Math.min(PROGRESS_INTERVAL_MS, Math.max(0, PROGRESS_INTERVAL_MS - waited));
      job.progressTimer = startTimer(delay, () => {
        job.progressTimer = undefined;
        emitProgress(job);
      });
    }
  }

  function finishJob(job: Job<unknown>, outcome: SchedulerOutcome<unknown>): void {
    job.state = 'finished';
    stopTimer(job.timeoutTimer);
    stopTimer(job.progressTimer);
    job.timeoutTimer = undefined;
    job.progressTimer = undefined;
    running.delete(job);
    dropKey(job);
    for (const caller of job.callers) {
      if (caller.state === 'settled') continue;
      const wasLive = caller.state === 'live';
      caller.state = 'settled';
      caller.resolve(wasLive ? outcome : CANCELLED);
    }
  }

  function onSettled(job: Job<unknown>, outcome: SchedulerOutcome<unknown>): void {
    if (job.state !== 'running') return;
    finishJob(job, outcome);
    pump();
  }

  function onTimeout(job: Job<unknown>): void {
    job.timeoutTimer = undefined;
    if (job.state !== 'running') return;
    const seconds = (job.timeoutMs ?? 0) / 1000;
    job.controller.abort();
    finishJob(job, {
      status: 'failed',
      code: 'job-timeout',
      message: `the job was still running after ${seconds} s`,
    });
    pump();
  }

  function start(job: Job<unknown>): void {
    job.state = 'running';
    running.add(job);
    if (job.timeoutMs !== undefined) {
      job.timeoutTimer = startTimer(job.timeoutMs, () => {
        onTimeout(job);
      });
    }
    let result: Promise<unknown>;
    try {
      result = Promise.resolve(job.run(job.controller.signal, (fraction) => report(job, fraction)));
    } catch (error) {
      result = Promise.reject(error);
    }
    result.then(
      (output) => {
        onSettled(job, { status: 'done', output });
      },
      (error: unknown) => {
        onSettled(job, failureOf(error));
      },
    );
  }

  function pump(): void {
    if (pumping || disposed) return;
    pumping = true;
    try {
      while (running.size < concurrency) {
        const next = takeNext();
        if (next === undefined) break;
        start(next);
      }
    } finally {
      pumping = false;
    }
  }

  function cancelCaller(job: Job<unknown>, caller: Caller<unknown>): void {
    if (caller.state !== 'live' || job.state === 'finished') return;
    const othersLive = job.callers.some((other) => other !== caller && other.state === 'live');
    if (othersLive) {
      caller.state = 'settled';
      caller.resolve(CANCELLED);
      return;
    }
    if (job.state === 'queued') {
      queue.splice(queue.indexOf(job), 1);
      finishJob(job, CANCELLED);
      return;
    }
    caller.state = 'cancelling';
    job.aborting = true;
    dropKey(job);
    stopTimer(job.progressTimer);
    job.progressTimer = undefined;
    job.controller.abort();
  }

  function cancelledHandle<T>(): SchedulerJob<T> {
    return {
      outcome: Promise.resolve<SchedulerOutcome<T>>(CANCELLED),
      setPriority: () => undefined,
      cancel: () => undefined,
    };
  }

  function submit<T>(submitOptions: SubmitOptions<T>): SchedulerJob<T> {
    const { timeoutMs, key } = submitOptions;
    if (timeoutMs !== undefined && !(timeoutMs > 0 && Number.isFinite(timeoutMs))) {
      throw new RangeError(`timeoutMs must be a positive finite number, not ${timeoutMs}`);
    }
    if (disposed) return cancelledHandle();

    let resolve: (outcome: SchedulerOutcome<T>) => void = () => undefined;
    const outcome = new Promise<SchedulerOutcome<T>>((onResolve) => {
      resolve = onResolve;
    });
    const caller: Caller<T> = {
      resolve,
      onProgress: submitOptions.onProgress,
      priority: submitOptions.priority ?? 'normal',
      state: 'live',
    };

    const shared = key === undefined ? undefined : (byKey.get(key) as Job<T> | undefined);
    let job: Job<T>;
    if (shared === undefined) {
      job = {
        key,
        run: submitOptions.run,
        timeoutMs,
        seq: nextSeq,
        callers: [caller],
        controller: new AbortController(),
        state: 'queued',
        aborting: false,
        timeoutTimer: undefined,
        progressTimer: undefined,
        reported: 0,
        lastEmitAt: -Infinity,
      };
      nextSeq += 1;
      queue.push(job as Job<unknown>);
      if (key !== undefined) byKey.set(key, job as Job<unknown>);
    } else {
      job = shared;
      job.callers.push(caller);
    }

    const jobOfCaller = job as Job<unknown>;
    const callerOf = caller as Caller<unknown>;
    if (shared === undefined) pump();
    return {
      outcome,
      setPriority(priority) {
        if (callerOf.state === 'live') callerOf.priority = priority;
      },
      cancel() {
        cancelCaller(jobOfCaller, callerOf);
      },
    };
  }

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    const jobs = [...queue, ...running];
    queue.length = 0;
    running.clear();
    byKey.clear();
    for (const job of jobs) {
      if (job.state === 'running') job.controller.abort();
      finishJob(job, CANCELLED);
    }
  }

  return {
    submit,
    stats: () => ({
      queued: queue.length,
      running: running.size,
      keys: byKey.size,
      timers: openTimers.size,
    }),
    dispose,
  };
}
