import { afterEach, describe, expect, it, vi } from 'vitest';

import { JobFailure, PROGRESS_INTERVAL_MS, createJobScheduler } from './scheduler';
import type {
  JobPriority,
  JobScheduler,
  SchedulerJob,
  SchedulerOptions,
  SchedulerOutcome,
  SchedulerTimers,
} from './scheduler';

class ManualTimers implements SchedulerTimers {
  time = 0;
  private nextId = 1;
  private readonly pending = new Map<number, { at: number; callback: () => void }>();

  now(): number {
    return this.time;
  }

  setTimeout(callback: () => void, delayMs: number): unknown {
    const id = this.nextId;
    this.nextId += 1;
    this.pending.set(id, { at: this.time + delayMs, callback });
    return id;
  }

  clearTimeout(handle: unknown): void {
    this.pending.delete(handle as number);
  }

  get count(): number {
    return this.pending.size;
  }

  advance(ms: number): void {
    const target = this.time + ms;
    for (;;) {
      let nextId: number | undefined;
      let nextAt = Infinity;
      for (const [id, timer] of this.pending) {
        if (timer.at <= target && timer.at < nextAt) {
          nextId = id;
          nextAt = timer.at;
        }
      }
      if (nextId === undefined) break;
      const due = this.pending.get(nextId);
      this.pending.delete(nextId);
      this.time = Math.max(this.time, nextAt);
      due?.callback();
    }
    this.time = target;
  }
}

async function flush(): Promise<void> {
  for (let i = 0; i < 10; i += 1) await Promise.resolve();
}

/** A job the test finishes by hand. */
class FakeJob {
  started = false;
  signal: AbortSignal | undefined;
  report: (fraction: number) => void = () => undefined;
  completed = false;
  private resolveRun: (value: string) => void = () => undefined;
  private rejectRun: (error: unknown) => void = () => undefined;
  private readonly promise = new Promise<string>((resolve, reject) => {
    this.resolveRun = resolve;
    this.rejectRun = reject;
  });
  readonly name: string;
  private readonly throwOnStart: boolean;

  constructor(name: string, throwOnStart = false) {
    this.name = name;
    this.throwOnStart = throwOnStart;
  }

  readonly run = (signal: AbortSignal, report: (fraction: number) => void): Promise<string> => {
    this.started = true;
    this.signal = signal;
    this.report = report;
    if (this.throwOnStart) {
      this.completed = true;
      throw new Error(`${this.name} threw on start`);
    }
    return this.promise;
  };

  finish(): void {
    this.completed = true;
    this.resolveRun(this.name);
  }

  fail(error: unknown): void {
    this.completed = true;
    this.rejectRun(error);
  }
}

interface Tracked {
  readonly job: FakeJob;
  readonly handle: SchedulerJob<string>;
  readonly outcomes: SchedulerOutcome<string>[];
  readonly progress: number[];
  progressAfterOutcome: boolean;
}

function harness(options: SchedulerOptions = {}) {
  const timers = new ManualTimers();
  const scheduler: JobScheduler = createJobScheduler({ timers, ...options });
  const started: string[] = [];
  const all: Tracked[] = [];

  function submit(
    name: string,
    extra: { priority?: JobPriority; key?: string; timeoutMs?: number; job?: FakeJob } = {},
  ): Tracked {
    const job = extra.job ?? new FakeJob(name);
    const outcomes: SchedulerOutcome<string>[] = [];
    const progress: number[] = [];
    const tracked: Tracked = {
      job,
      outcomes,
      progress,
      progressAfterOutcome: false,
      handle: scheduler.submit<string>({
        run: (signal, report) => {
          started.push(name);
          return job.run(signal, report);
        },
        ...(extra.priority === undefined ? {} : { priority: extra.priority }),
        ...(extra.key === undefined ? {} : { key: extra.key }),
        ...(extra.timeoutMs === undefined ? {} : { timeoutMs: extra.timeoutMs }),
        onProgress: (fraction) => {
          if (outcomes.length > 0) tracked.progressAfterOutcome = true;
          progress.push(fraction);
        },
      }),
    };
    void tracked.handle.outcome.then((outcome) => outcomes.push(outcome));
    all.push(tracked);
    return tracked;
  }

  return { timers, scheduler, started, submit, all };
}

afterEach(() => {
  vi.useRealTimers();
});

describe('priority order', () => {
  it('starts user, then normal, then background jobs, first come first served within one priority', async () => {
    const h = harness({ concurrency: 1 });
    const blocker = h.submit('blocker');
    h.submit('bg1', { priority: 'background' });
    h.submit('n1');
    h.submit('u1', { priority: 'user' });
    h.submit('bg2', { priority: 'background' });
    h.submit('n2', { priority: 'normal' });
    h.submit('u2', { priority: 'user' });
    expect(h.started).toEqual(['blocker']);

    blocker.job.finish();
    for (const name of ['u1', 'u2', 'n1', 'n2', 'bg1', 'bg2']) {
      await flush();
      const current = h.all.find((tracked) => tracked.job.name === name);
      expect(current?.job.started).toBe(true);
      current?.job.finish();
    }
    await flush();
    expect(h.started).toEqual(['blocker', 'u1', 'u2', 'n1', 'n2', 'bg1', 'bg2']);
  });

  it('does not pre-empt a running job for a higher priority', async () => {
    const h = harness({ concurrency: 1 });
    const low = h.submit('low', { priority: 'background' });
    const high = h.submit('high', { priority: 'user' });
    await flush();
    expect(low.job.started).toBe(true);
    expect(low.job.signal?.aborted).toBe(false);
    expect(high.job.started).toBe(false);
  });

  it('raising a queued job priority moves it ahead, keeping its place among equals', async () => {
    const h = harness({ concurrency: 1 });
    const blocker = h.submit('blocker');
    h.submit('a', { priority: 'background' });
    const b = h.submit('b', { priority: 'background' });
    h.submit('c', { priority: 'background' });
    b.handle.setPriority('user');
    blocker.job.finish();
    await flush();
    expect(h.started).toEqual(['blocker', 'b']);
  });

  it('lowering a queued job priority moves it behind', async () => {
    const h = harness({ concurrency: 1 });
    const blocker = h.submit('blocker');
    const a = h.submit('a', { priority: 'user' });
    h.submit('b', { priority: 'normal' });
    a.handle.setPriority('background');
    blocker.job.finish();
    await flush();
    expect(h.started).toEqual(['blocker', 'b']);
  });

  it('setPriority on a running or finished job changes nothing', async () => {
    const h = harness({ concurrency: 1 });
    const a = h.submit('a', { priority: 'background' });
    a.handle.setPriority('user');
    a.job.finish();
    await flush();
    a.handle.setPriority('background');
    expect(a.outcomes).toEqual([{ status: 'done', output: 'a' }]);
  });
});

describe('concurrency', () => {
  it('runs at most `concurrency` jobs and starts the next as one finishes', async () => {
    const h = harness({ concurrency: 3 });
    const jobs = Array.from({ length: 8 }, (_, i) => h.submit(`j${i}`));
    expect(h.scheduler.stats()).toMatchObject({ running: 3, queued: 5 });
    jobs[1]?.job.finish();
    await flush();
    expect(h.scheduler.stats()).toMatchObject({ running: 3, queued: 4 });
    expect(h.started).toEqual(['j0', 'j1', 'j2', 'j3']);
  });

  it('defaults to two jobs at once', () => {
    const h = harness();
    for (let i = 0; i < 5; i += 1) h.submit(`j${i}`);
    expect(h.scheduler.stats().running).toBe(2);
  });

  it('rejects a concurrency that is not an integer of at least 1', () => {
    for (const concurrency of [0, -1, 1.5, Number.NaN, Infinity]) {
      expect(() => createJobScheduler({ concurrency })).toThrow(RangeError);
    }
  });

  it('rejects a timeout that is not a positive finite number', () => {
    const h = harness();
    for (const timeoutMs of [0, -5, Number.NaN, Infinity]) {
      expect(() => h.submit('x', { timeoutMs })).toThrow(RangeError);
    }
    expect(h.scheduler.stats()).toEqual({ queued: 0, running: 0, keys: 0, timers: 0 });
  });
});

describe('outcomes', () => {
  it('resolves done with the output', async () => {
    const h = harness();
    const a = h.submit('a');
    a.job.finish();
    await flush();
    expect(a.outcomes).toEqual([{ status: 'done', output: 'a' }]);
  });

  it('a throwing job fails as failed and the queue keeps going', async () => {
    const h = harness({ concurrency: 1 });
    const sync = h.submit('sync', { job: new FakeJob('sync', true) });
    const rejecting = h.submit('rejecting');
    const nonError = h.submit('non-error');
    const coded = h.submit('coded');
    const last = h.submit('last');
    await flush();
    expect(sync.outcomes).toEqual([
      { status: 'failed', code: 'failed', message: 'sync threw on start' },
    ]);
    rejecting.job.fail(new Error('boom'));
    await flush();
    expect(rejecting.outcomes).toEqual([{ status: 'failed', code: 'failed', message: 'boom' }]);
    nonError.job.fail('plain text');
    await flush();
    expect(nonError.outcomes).toEqual([
      { status: 'failed', code: 'failed', message: 'plain text' },
    ]);
    coded.job.fail(new JobFailure('source-unavailable', 'no picture'));
    await flush();
    expect(coded.outcomes).toEqual([
      { status: 'failed', code: 'source-unavailable', message: 'no picture' },
    ]);
    expect(last.job.started).toBe(true);
    last.job.finish();
    await flush();
    expect(last.outcomes).toEqual([{ status: 'done', output: 'last' }]);
    expect(h.scheduler.stats()).toEqual({ queued: 0, running: 0, keys: 0, timers: 0 });
  });

  it('settles a job once when its run settles twice or the cancel comes late', async () => {
    const h = harness();
    const a = h.submit('a');
    a.job.finish();
    await flush();
    a.job.fail(new Error('late'));
    a.handle.cancel();
    await flush();
    expect(a.outcomes).toEqual([{ status: 'done', output: 'a' }]);
  });
});

describe('cancellation', () => {
  it('a cancelled queued job is cancelled at once and never starts', async () => {
    const h = harness({ concurrency: 1 });
    const blocker = h.submit('blocker');
    const queued = h.submit('queued');
    const next = h.submit('next');
    queued.handle.cancel();
    await flush();
    expect(queued.outcomes).toEqual([{ status: 'cancelled' }]);
    expect(h.scheduler.stats().queued).toBe(1);
    blocker.job.finish();
    await flush();
    expect(queued.job.started).toBe(false);
    expect(next.job.started).toBe(true);
  });

  it('a cancelled running job sees the abort and is cancelled once it settles', async () => {
    const h = harness({ concurrency: 1 });
    const running = h.submit('running');
    const waiting = h.submit('waiting');
    running.handle.cancel();
    await flush();
    expect(running.job.signal?.aborted).toBe(true);
    expect(running.outcomes).toEqual([]);
    expect(waiting.job.started).toBe(false);
    expect(h.scheduler.stats().running).toBe(1);

    running.job.finish();
    await flush();
    expect(running.outcomes).toEqual([{ status: 'cancelled' }]);
    expect(waiting.job.started).toBe(true);
  });

  it('a cancelled running job that rejects is cancelled, not failed', async () => {
    const h = harness();
    const running = h.submit('running');
    running.handle.cancel();
    running.job.fail(new Error('aborted'));
    await flush();
    expect(running.outcomes).toEqual([{ status: 'cancelled' }]);
  });

  it('cancelling twice changes nothing', async () => {
    const h = harness();
    const running = h.submit('running');
    running.handle.cancel();
    running.handle.cancel();
    running.job.finish();
    await flush();
    expect(running.outcomes).toEqual([{ status: 'cancelled' }]);
  });
});

describe('dispose', () => {
  it('cancels queued and running jobs, settles every outcome, and clears every timer', async () => {
    const h = harness({ concurrency: 2 });
    const a = h.submit('a', { timeoutMs: 5000 });
    const b = h.submit('b', { timeoutMs: 5000, key: 'k' });
    const c = h.submit('c');
    const d = h.submit('d', { priority: 'user' });
    a.job.report(0.5);
    a.job.report(0.7);
    expect(h.timers.count).toBeGreaterThan(0);

    h.scheduler.dispose();
    await flush();
    for (const tracked of [a, b, c, d]) expect(tracked.outcomes).toEqual([{ status: 'cancelled' }]);
    expect(a.job.signal?.aborted).toBe(true);
    expect(b.job.signal?.aborted).toBe(true);
    expect(c.job.started).toBe(false);
    expect(h.scheduler.stats()).toEqual({ queued: 0, running: 0, keys: 0, timers: 0 });
    expect(h.timers.count).toBe(0);
  });

  it('ignores a late result, answers a later submit as cancelled, and is idempotent', async () => {
    const h = harness();
    const a = h.submit('a');
    h.scheduler.dispose();
    h.scheduler.dispose();
    a.job.finish();
    const late = h.submit('late');
    await flush();
    expect(a.outcomes).toEqual([{ status: 'cancelled' }]);
    expect(late.outcomes).toEqual([{ status: 'cancelled' }]);
    expect(late.job.started).toBe(false);
    late.handle.cancel();
    late.handle.setPriority('user');
  });

  it('a late rejection after dispose is handled', async () => {
    const h = harness();
    const a = h.submit('a');
    h.scheduler.dispose();
    a.job.fail(new Error('after dispose'));
    await flush();
    expect(a.outcomes).toEqual([{ status: 'cancelled' }]);
  });
});

describe('progress', () => {
  it('delivers fractions in order, never decreasing, clamped to 1', async () => {
    const h = harness();
    const a = h.submit('a');
    a.job.report(0.1);
    h.timers.advance(PROGRESS_INTERVAL_MS);
    a.job.report(0.05);
    a.job.report(Number.NaN);
    a.job.report(-1);
    a.job.report(0.4);
    h.timers.advance(PROGRESS_INTERVAL_MS);
    a.job.report(7);
    h.timers.advance(PROGRESS_INTERVAL_MS);
    expect(a.progress).toEqual([0.1, 0.4, 1]);
  });

  it('delivers at most one event per interval, the latest fraction last', () => {
    const h = harness();
    const a = h.submit('a');
    a.job.report(0.1);
    h.timers.advance(10);
    a.job.report(0.2);
    h.timers.advance(10);
    a.job.report(0.3);
    expect(a.progress).toEqual([0.1]);
    h.timers.advance(PROGRESS_INTERVAL_MS - 20);
    expect(a.progress).toEqual([0.1, 0.3]);
    expect(h.timers.count).toBe(0);
  });

  it('delivers nothing after the outcome and holds no timer', async () => {
    const h = harness();
    const a = h.submit('a');
    a.job.report(0.1);
    a.job.report(0.2);
    a.job.finish();
    await flush();
    a.job.report(0.9);
    expect(h.scheduler.stats().timers).toBe(0);
    h.timers.advance(1000);
    expect(a.progress).toEqual([0.1]);
    expect(a.progressAfterOutcome).toBe(false);
    expect(h.scheduler.stats().timers).toBe(0);
  });

  it('delivers nothing after a cancel', () => {
    const h = harness();
    const a = h.submit('a');
    a.job.report(0.1);
    a.job.report(0.2);
    a.handle.cancel();
    a.job.report(0.5);
    expect(h.scheduler.stats().timers).toBe(0);
    h.timers.advance(1000);
    expect(a.progress).toEqual([0.1]);
    expect(h.scheduler.stats().timers).toBe(0);
  });

  it('a throwing listener neither stops the job nor the scheduler', async () => {
    const h = harness();
    const job = new FakeJob('a');
    const outcomes: SchedulerOutcome<string>[] = [];
    const handle = h.scheduler.submit<string>({
      run: job.run,
      onProgress: () => {
        throw new Error('listener');
      },
    });
    void handle.outcome.then((outcome) => outcomes.push(outcome));
    job.report(0.5);
    job.finish();
    await flush();
    expect(outcomes).toEqual([{ status: 'done', output: 'a' }]);
  });
});

describe('timeout', () => {
  it('fails a job still running after its timeout, aborts it, frees its slot, ignores its late result', async () => {
    const h = harness({ concurrency: 1 });
    const slow = h.submit('slow', { timeoutMs: 1000 });
    const next = h.submit('next');
    h.timers.advance(999);
    await flush();
    expect(slow.outcomes).toEqual([]);
    h.timers.advance(1);
    await flush();
    expect(slow.outcomes).toEqual([
      { status: 'failed', code: 'job-timeout', message: 'the job was still running after 1 s' },
    ]);
    expect(slow.job.signal?.aborted).toBe(true);
    expect(next.job.started).toBe(true);
    slow.job.finish();
    await flush();
    expect(slow.outcomes).toHaveLength(1);
  });

  it('a late rejection after a timeout is handled', async () => {
    const h = harness();
    const slow = h.submit('slow', { timeoutMs: 10 });
    h.timers.advance(10);
    slow.job.fail(new Error('late'));
    await flush();
    expect(slow.outcomes).toHaveLength(1);
    expect(slow.outcomes[0]).toMatchObject({ status: 'failed', code: 'job-timeout' });
  });

  it('counts from the start of the run, not the submission', async () => {
    const h = harness({ concurrency: 1 });
    const first = h.submit('first');
    const second = h.submit('second', { timeoutMs: 100 });
    h.timers.advance(500);
    first.job.finish();
    await flush();
    h.timers.advance(99);
    await flush();
    expect(second.outcomes).toEqual([]);
    h.timers.advance(1);
    await flush();
    expect(second.outcomes[0]).toMatchObject({ code: 'job-timeout' });
  });

  it('clears the timer when the job finishes in time', async () => {
    const h = harness();
    const a = h.submit('a', { timeoutMs: 1000 });
    expect(h.timers.count).toBe(1);
    a.job.finish();
    await flush();
    expect(h.timers.count).toBe(0);
  });

  it('a timed-out job that a caller had cancelled is cancelled', async () => {
    const h = harness();
    const a = h.submit('a', { timeoutMs: 10 });
    a.handle.cancel();
    h.timers.advance(10);
    await flush();
    expect(a.outcomes).toEqual([{ status: 'cancelled' }]);
  });

  it('works on the default timers under fake timers', async () => {
    vi.useFakeTimers();
    const scheduler = createJobScheduler({ concurrency: 1 });
    const job = new FakeJob('a');
    const handle = scheduler.submit<string>({ run: job.run, timeoutMs: 50 });
    const outcome = handle.outcome;
    await vi.advanceTimersByTimeAsync(50);
    await expect(outcome).resolves.toMatchObject({ status: 'failed', code: 'job-timeout' });
    expect(scheduler.stats().timers).toBe(0);
  });
});

describe('de-duplication by key', () => {
  it('runs once, gives every caller the outcome and every caller the progress', async () => {
    const h = harness();
    const first = h.submit('probe', { key: 'probe:/a' });
    const second = h.submit('probe-again', { key: 'probe:/a' });
    expect(h.started).toEqual(['probe']);
    expect(h.scheduler.stats()).toMatchObject({ running: 1, keys: 1 });
    first.job.report(0.5);
    first.job.finish();
    await flush();
    expect(first.outcomes).toEqual([{ status: 'done', output: 'probe' }]);
    expect(second.outcomes).toEqual([{ status: 'done', output: 'probe' }]);
    expect(second.progress).toEqual([0.5]);
    expect(h.scheduler.stats().keys).toBe(0);
  });

  it('keeps the first submission order and the highest priority asked', async () => {
    const h = harness({ concurrency: 1 });
    const blocker = h.submit('blocker');
    const shared = h.submit('shared', { key: 'k', priority: 'background' });
    h.submit('other', { priority: 'normal' });
    h.submit('shared-again', { key: 'k', priority: 'user' });
    blocker.job.finish();
    await flush();
    expect(h.started).toEqual(['blocker', 'shared']);
    shared.job.finish();
    await flush();
  });

  it('drops a raised priority when the caller that asked it cancels', async () => {
    const h = harness({ concurrency: 1 });
    const blocker = h.submit('blocker');
    h.submit('shared', { key: 'k', priority: 'background' });
    const loud = h.submit('shared-loud', { key: 'k', priority: 'user' });
    h.submit('other', { priority: 'normal' });
    loud.handle.cancel();
    blocker.job.finish();
    await flush();
    expect(h.started).toEqual(['blocker', 'other']);
  });

  it('is cancelled only when every caller has cancelled', async () => {
    const h = harness();
    const first = h.submit('job', { key: 'k' });
    const second = h.submit('job-2', { key: 'k' });
    first.handle.cancel();
    await flush();
    expect(first.outcomes).toEqual([{ status: 'cancelled' }]);
    expect(first.job.signal?.aborted).toBe(false);
    expect(second.outcomes).toEqual([]);

    second.handle.cancel();
    expect(first.job.signal?.aborted).toBe(true);
    first.job.finish();
    await flush();
    expect(second.outcomes).toEqual([{ status: 'cancelled' }]);
  });

  it('a cancelled caller sees no progress and no output', async () => {
    const h = harness();
    const first = h.submit('job', { key: 'k' });
    const second = h.submit('job-2', { key: 'k' });
    first.handle.cancel();
    first.job.report(0.5);
    first.job.finish();
    await flush();
    expect(first.progress).toEqual([]);
    expect(first.outcomes).toEqual([{ status: 'cancelled' }]);
    expect(second.outcomes).toEqual([{ status: 'done', output: 'job' }]);
  });

  it('a queued shared job is removed only when every caller has cancelled', async () => {
    const h = harness({ concurrency: 1 });
    h.submit('blocker');
    const first = h.submit('job', { key: 'k' });
    const second = h.submit('job-2', { key: 'k' });
    first.handle.cancel();
    expect(h.scheduler.stats()).toMatchObject({ queued: 1, keys: 1 });
    second.handle.cancel();
    await flush();
    expect(h.scheduler.stats()).toMatchObject({ queued: 0, keys: 0 });
    expect(second.outcomes).toEqual([{ status: 'cancelled' }]);
  });

  it('a submission after the job was aborted starts a job of its own', async () => {
    const h = harness();
    const first = h.submit('first', { key: 'k' });
    first.handle.cancel();
    const second = h.submit('second', { key: 'k' });
    expect(second.job.started).toBe(true);
    first.job.finish();
    second.job.finish();
    await flush();
    expect(first.outcomes).toEqual([{ status: 'cancelled' }]);
    expect(second.outcomes).toEqual([{ status: 'done', output: 'second' }]);
  });

  it('a submission after the job finished runs again; no key never joins', async () => {
    const h = harness();
    const first = h.submit('first', { key: 'k' });
    first.job.finish();
    await flush();
    const again = h.submit('again', { key: 'k' });
    expect(again.job.started).toBe(true);
    const plainA = h.submit('plain-a');
    const plainB = h.submit('plain-b');
    expect(h.started).toEqual(['first', 'again', 'plain-a']);
    expect(plainB.job.started).toBe(false);
    again.job.finish();
    await flush();
    expect(plainA.job.started).toBe(true);
    expect(plainB.job.started).toBe(true);
  });

  it('a failure reaches every caller', async () => {
    const h = harness();
    const first = h.submit('job', { key: 'k' });
    const second = h.submit('job-2', { key: 'k' });
    first.job.fail(new Error('boom'));
    await flush();
    expect(first.outcomes).toEqual([{ status: 'failed', code: 'failed', message: 'boom' }]);
    expect(second.outcomes).toEqual(first.outcomes);
  });
});

function mulberry32(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Walk {
  readonly seed: number;
  readonly jobs: number;
  readonly concurrency: number;
  readonly timeouts: boolean;
  readonly disposeAt: number | undefined;
}

const WALKS: readonly Walk[] = [
  { seed: 1, jobs: 2000, concurrency: 1, timeouts: false, disposeAt: undefined },
  { seed: 2, jobs: 2000, concurrency: 2, timeouts: false, disposeAt: undefined },
  { seed: 3, jobs: 2000, concurrency: 5, timeouts: false, disposeAt: undefined },
  { seed: 4, jobs: 2000, concurrency: 2, timeouts: true, disposeAt: undefined },
  { seed: 5, jobs: 2000, concurrency: 3, timeouts: true, disposeAt: undefined },
  { seed: 6, jobs: 2000, concurrency: 2, timeouts: false, disposeAt: 1200 },
  { seed: 7, jobs: 2000, concurrency: 4, timeouts: true, disposeAt: 700 },
  { seed: 8, jobs: 2000, concurrency: 1, timeouts: true, disposeAt: 1900 },
];

const PRIORITIES: readonly JobPriority[] = ['user', 'normal', 'background'];

async function walk({ seed, jobs, concurrency, timeouts, disposeAt }: Walk): Promise<void> {
  const random = mulberry32(seed);
  const pick = (count: number): number => Math.floor(random() * count);
  const h = harness({ concurrency });
  const cancelled = new Set<Tracked>();
  let submitted = 0;
  let disposed = false;

  const unfinished = (): FakeJob[] =>
    h.all.filter((t) => t.job.started && !t.job.completed).map((t) => t.job);

  async function check(): Promise<void> {
    await flush();
    expect(h.scheduler.stats().running).toBeLessThanOrEqual(concurrency);
    if (!timeouts && !disposed) expect(unfinished().length).toBeLessThanOrEqual(concurrency);
    let violations = 0;
    for (const tracked of h.all) {
      if (tracked.outcomes.length > 1 || tracked.progressAfterOutcome) violations += 1;
    }
    expect(violations).toBe(0);
  }

  while (submitted < jobs || h.scheduler.stats().queued + h.scheduler.stats().running > 0) {
    const roll = random();
    if (submitted < jobs && roll < 0.4) {
      const keyed = random() < 0.3;
      h.submit(`j${submitted}`, {
        priority: PRIORITIES[pick(3)],
        ...(keyed ? { key: `k${pick(25)}` } : {}),
        ...(timeouts && random() < 0.4 ? { timeoutMs: 1 + pick(400) } : {}),
        job: new FakeJob(`j${submitted}`, random() < 0.05),
      });
      submitted += 1;
    } else if (roll < 0.6) {
      const live = unfinished();
      const job = live[pick(live.length)];
      if (job !== undefined) {
        if (random() < 0.15) job.fail(new Error('boom'));
        else job.finish();
      }
    } else if (roll < 0.7) {
      const tracked = h.all[pick(h.all.length)];
      if (tracked !== undefined) {
        if (tracked.outcomes.length === 0) cancelled.add(tracked);
        tracked.handle.cancel();
      }
    } else if (roll < 0.78) {
      h.all[pick(h.all.length)]?.handle.setPriority(PRIORITIES[pick(3)] ?? 'normal');
    } else if (roll < 0.9) {
      const live = unfinished();
      live[pick(live.length)]?.report(random());
    } else if (roll < 0.97) {
      h.timers.advance(pick(150));
    } else if (!disposed && disposeAt !== undefined && submitted >= disposeAt) {
      h.scheduler.dispose();
      disposed = true;
      break;
    }
    await check();
    if (disposed) break;
    // A drain step when only stalled jobs remain.
    if (submitted >= jobs && random() < 0.5) {
      for (const job of unfinished()) {
        if (random() < 0.5) job.finish();
      }
    }
  }

  if (!disposed && disposeAt !== undefined) {
    h.scheduler.dispose();
    disposed = true;
  }
  for (let guard = 0; guard < 10_000; guard += 1) {
    const stats = h.scheduler.stats();
    if (stats.queued + stats.running === 0) break;
    for (const job of unfinished()) job.finish();
    h.timers.advance(500);
    await flush();
  }
  for (const job of unfinished()) job.finish();
  await flush();

  expect(h.all).toHaveLength(submitted);
  const finishedNames = new Set(h.all.filter((t) => t.job.completed).map((t) => t.job.name));
  for (const tracked of h.all) {
    expect(tracked.outcomes).toHaveLength(1);
    expect(tracked.progressAfterOutcome).toBe(false);
    let last = 0;
    for (const fraction of tracked.progress) {
      expect(fraction).toBeGreaterThanOrEqual(last);
      expect(fraction).toBeLessThanOrEqual(1);
      last = fraction;
    }
    if (cancelled.has(tracked)) expect(tracked.outcomes[0]).toEqual({ status: 'cancelled' });
    else if (!disposed) expect(tracked.outcomes[0]?.status).not.toBe('cancelled');
    const outcome = tracked.outcomes[0];
    if (outcome?.status === 'done') expect(finishedNames.has(outcome.output)).toBe(true);
  }
  expect(h.scheduler.stats()).toEqual({ queued: 0, running: 0, keys: 0, timers: 0 });
  expect(h.timers.count).toBe(0);
}

describe('seeded random sequences', () => {
  it.each(WALKS.map((w) => [w.seed, w] as const))(
    'every one of 2000 jobs settles exactly once, within the limit, seed %i',
    async (_seed, spec) => {
      await walk(spec);
    },
    60_000,
  );
});
