import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createDecoderPool } from './decoder-pool';
import type { DecoderPool, PoolRequest } from './decoder-pool';
import { FrameRequestError } from './frame-request-error';

class FakeSlot {
  readonly key: string;
  disposeCount = 0;

  constructor(key: string) {
    this.key = key;
  }

  dispose(): void {
    this.disposeCount += 1;
  }
}

interface Deferred<T> {
  readonly promise: Promise<T>;
  resolve(value: T): void;
  reject(error: unknown): void;
}

function deferred<T>(): Deferred<T> {
  let resolve: (value: T) => void = () => undefined;
  let reject: (error: unknown) => void = () => undefined;
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });
  return { promise, resolve, reject };
}

const TIMEOUT = 1000;

function harness(maxDecoders = 2) {
  const slots: FakeSlot[] = [];
  const opened: string[] = [];
  const pool: DecoderPool<FakeSlot> = createDecoderPool<FakeSlot>({
    maxDecoders,
    requestTimeoutMs: TIMEOUT,
  });
  function run<T>(
    key: string,
    work: (slot: FakeSlot, signal: AbortSignal) => Promise<T>,
    extra: Partial<PoolRequest<FakeSlot, T>> = {},
  ): Promise<T> {
    return pool.run<T>({
      key,
      open: () => {
        const slot = new FakeSlot(key);
        slots.push(slot);
        opened.push(key);
        return slot;
      },
      work,
      ...extra,
    });
  }
  return { pool, slots, opened, run };
}

/** Attaches a handler at once, so a rejection is never unhandled. */
function outcomeOf<T>(promise: Promise<T>): { value?: T; error?: unknown; settled: boolean } {
  const outcome: { value?: T; error?: unknown; settled: boolean } = { settled: false };
  promise.then(
    (value) => {
      outcome.value = value;
      outcome.settled = true;
    },
    (error: unknown) => {
      outcome.error = error;
      outcome.settled = true;
    },
  );
  return outcome;
}

function mulberry32(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296;
  };
}

async function settle(): Promise<void> {
  await vi.advanceTimersByTimeAsync(0);
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('decoder pool: slots', () => {
  it('reuses the idle slot of a key', async () => {
    const { run, slots } = harness();
    const seen: FakeSlot[] = [];
    await run('a', (slot) => Promise.resolve(seen.push(slot)));
    await run('a', (slot) => Promise.resolve(seen.push(slot)));
    expect(slots).toHaveLength(1);
    expect(seen[0]).toBe(seen[1]);
  });

  it('gives each key a slot, up to maxDecoders', async () => {
    const { run, slots, pool } = harness(2);
    await run('a', () => Promise.resolve(1));
    await run('b', () => Promise.resolve(1));
    expect(slots.map((slot) => slot.key)).toEqual(['a', 'b']);
    expect(pool.stats()).toEqual({ slots: 2, busy: 0, queued: 0 });
  });

  it('disposes the least recently used slot, not the most recent, when a third key comes', async () => {
    const { run, slots, pool } = harness(2);
    await run('a', () => Promise.resolve(1));
    await run('b', () => Promise.resolve(1));
    await run('a', () => Promise.resolve(1));
    await run('c', () => Promise.resolve(1));
    const byKey = (key: string) => slots.find((slot) => slot.key === key);
    expect(byKey('b')?.disposeCount).toBe(1);
    expect(byKey('a')?.disposeCount).toBe(0);
    expect(byKey('c')?.disposeCount).toBe(0);
    expect(pool.stats().slots).toBe(2);
    pool.dispose();
    expect(slots.map((slot) => slot.disposeCount)).toEqual([1, 1, 1]);
  });

  it('gives a second slot to a key whose slot is busy, when there is room', async () => {
    const { run, slots, pool } = harness(2);
    const first = deferred<number>();
    const second = deferred<number>();
    const one = run('a', () => first.promise);
    const two = run('a', () => second.promise);
    await settle();
    expect(slots).toHaveLength(2);
    expect(pool.stats()).toEqual({ slots: 2, busy: 2, queued: 0 });
    first.resolve(1);
    second.resolve(2);
    expect(await Promise.all([one, two])).toEqual([1, 2]);
  });

  it('prefers the idle slot of the key that the request scores highest', async () => {
    const { run, slots } = harness(2);
    const first = deferred<number>();
    const second = deferred<number>();
    const one = run('a', () => first.promise);
    const two = run('a', () => second.promise);
    await settle();
    first.resolve(1);
    second.resolve(2);
    await Promise.all([one, two]);
    const wanted = slots[0] as FakeSlot;
    let used: FakeSlot | undefined;
    await run(
      'a',
      (slot) => {
        used = slot;
        return Promise.resolve(0);
      },
      { prefer: (slot) => (slot === wanted ? 1 : 0) },
    );
    expect(used).toBe(wanted);
  });

  it('queues first in, first out when every slot is busy', async () => {
    const { run, opened, pool } = harness(1);
    const gates = [deferred<string>(), deferred<string>(), deferred<string>()];
    const order: string[] = [];
    const results = ['a', 'b', 'c'].map((key, index) =>
      run(key, () => {
        order.push(key);
        return (gates[index] as Deferred<string>).promise;
      }),
    );
    await settle();
    expect(order).toEqual(['a']);
    expect(pool.stats()).toEqual({ slots: 1, busy: 1, queued: 2 });
    (gates[0] as Deferred<string>).resolve('A');
    await settle();
    expect(order).toEqual(['a', 'b']);
    (gates[1] as Deferred<string>).resolve('B');
    await settle();
    (gates[2] as Deferred<string>).resolve('C');
    expect(await Promise.all(results)).toEqual(['A', 'B', 'C']);
    expect(opened).toEqual(['a', 'b', 'c']);
  });

  it.each([1, 2, 3])('never holds more slots than maxDecoders = %i', async (maxDecoders) => {
    const { run, pool } = harness(maxDecoders);
    const gates = Array.from({ length: 6 }, () => deferred<number>());
    const results = gates.map((gate, index) => run(`k${index}`, () => gate.promise));
    await settle();
    expect(pool.stats()).toEqual({
      slots: maxDecoders,
      busy: maxDecoders,
      queued: 6 - maxDecoders,
    });
    for (const gate of gates) {
      gate.resolve(1);
      await settle();
      expect(pool.stats().slots).toBeLessThanOrEqual(maxDecoders);
    }
    await Promise.all(results);
  });

  it('opens a slot that is built asynchronously, and counts its place while it opens', async () => {
    const { pool } = harness(1);
    const opening = deferred<FakeSlot>();
    const result = pool.run({
      key: 'a',
      open: () => opening.promise,
      work: () => Promise.resolve('done'),
    });
    await settle();
    expect(pool.stats()).toEqual({ slots: 1, busy: 1, queued: 0 });
    opening.resolve(new FakeSlot('a'));
    expect(await result).toBe('done');
  });

  it('rejects with the open failure and frees the place', async () => {
    const { pool, run } = harness(1);
    await expect(
      pool.run({
        key: 'a',
        open: () => Promise.reject(new Error('cannot open')),
        work: () => Promise.resolve(1),
      }),
    ).rejects.toThrow('cannot open');
    expect(pool.stats().slots).toBe(0);
    expect(await run('b', () => Promise.resolve(2))).toBe(2);
  });
});

describe('decoder pool: settling', () => {
  it('rejects a request whose work never answers, tearing its slot down', async () => {
    const { run, slots, pool } = harness();
    const outcome = outcomeOf(run('a', () => new Promise<number>(() => undefined)));
    await vi.advanceTimersByTimeAsync(TIMEOUT - 1);
    expect(outcome.settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(outcome.error).toBeInstanceOf(FrameRequestError);
    expect((outcome.error as FrameRequestError).code).toBe('timeout');
    expect(slots[0]?.disposeCount).toBe(1);
    expect(pool.stats().slots).toBe(0);
    expect(await run('a', () => Promise.resolve(5))).toBe(5);
    expect(slots).toHaveLength(2);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('counts the time spent queued', async () => {
    const { run } = harness(1);
    const hung = outcomeOf(run('a', () => new Promise<number>(() => undefined)));
    await vi.advanceTimersByTimeAsync(600);
    const queued = outcomeOf(run('b', () => new Promise<number>(() => undefined)));
    await vi.advanceTimersByTimeAsync(TIMEOUT - 600);
    expect((hung.error as FrameRequestError).code).toBe('timeout');
    expect(queued.settled).toBe(false);
    await vi.advanceTimersByTimeAsync(599);
    expect(queued.settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect((queued.error as FrameRequestError).code).toBe('timeout');
  });

  it('clears its timer when the work finishes', async () => {
    const { run } = harness();
    await run('a', () => Promise.resolve(1));
    expect(vi.getTimerCount()).toBe(0);
  });

  it('rejects a queued request that is aborted, without running it', async () => {
    const { run, pool } = harness(1);
    const holder = deferred<number>();
    const ran = vi.fn(() => Promise.resolve(1));
    const first = run('a', () => holder.promise);
    const controller = new AbortController();
    const queued = outcomeOf(run('b', ran, { signal: controller.signal }));
    await settle();
    controller.abort();
    await settle();
    expect((queued.error as FrameRequestError).code).toBe('aborted');
    expect(pool.stats().queued).toBe(0);
    holder.resolve(1);
    await first;
    expect(ran).not.toHaveBeenCalled();
  });

  it('rejects a running request at once when aborted, keeps the slot busy until its work ends, then reuses it', async () => {
    const { run, slots, pool } = harness();
    const work = deferred<string>();
    const discarded: string[] = [];
    const controller = new AbortController();
    let workSignal: AbortSignal | undefined;
    const outcome = outcomeOf(
      run(
        'a',
        (_slot, signal) => {
          workSignal = signal;
          return work.promise;
        },
        { signal: controller.signal, discard: (late) => discarded.push(late) },
      ),
    );
    await settle();
    controller.abort();
    await settle();
    expect((outcome.error as FrameRequestError).code).toBe('aborted');
    expect(workSignal?.aborted).toBe(true);
    expect(pool.stats().busy).toBe(1);
    work.resolve('late frame');
    await settle();
    expect(discarded).toEqual(['late frame']);
    expect(pool.stats()).toEqual({ slots: 1, busy: 0, queued: 0 });
    expect(slots[0]?.disposeCount).toBe(0);
    expect(await run('a', () => Promise.resolve('next'))).toBe('next');
    expect(slots).toHaveLength(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('tears the slot down when the work of an aborted request never ends', async () => {
    const { run, slots, pool } = harness();
    const controller = new AbortController();
    const outcome = outcomeOf(
      run('a', () => new Promise<number>(() => undefined), { signal: controller.signal }),
    );
    await settle();
    controller.abort();
    await vi.advanceTimersByTimeAsync(TIMEOUT);
    expect((outcome.error as FrameRequestError).code).toBe('aborted');
    expect(slots[0]?.disposeCount).toBe(1);
    expect(pool.stats().slots).toBe(0);
  });

  it('rejects at once for a signal that is already aborted, opening nothing', async () => {
    const { run, opened } = harness();
    const controller = new AbortController();
    controller.abort();
    await expect(
      run('a', () => Promise.resolve(1), { signal: controller.signal }),
    ).rejects.toMatchObject({
      code: 'aborted',
    });
    expect(opened).toEqual([]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('disposes the slot of a request whose work fails, and rejects with that error', async () => {
    const { run, slots, pool } = harness();
    await expect(run('a', () => Promise.reject(new Error('decode broke')))).rejects.toThrow(
      'decode broke',
    );
    expect(slots[0]?.disposeCount).toBe(1);
    expect(pool.stats().slots).toBe(0);
  });

  it('keeps the slot of a request whose work ends as aborted', async () => {
    const { run, slots, pool } = harness();
    await expect(
      run('a', () => Promise.reject(new FrameRequestError('aborted', 'stopped'))),
    ).rejects.toMatchObject({ code: 'aborted' });
    expect(slots[0]?.disposeCount).toBe(0);
    expect(pool.stats().slots).toBe(1);
  });

  it('disposes a slot that opens after its request timed out', async () => {
    const { pool } = harness();
    const opening = deferred<FakeSlot>();
    const outcome = outcomeOf(
      pool.run({ key: 'a', open: () => opening.promise, work: () => Promise.resolve(1) }),
    );
    await vi.advanceTimersByTimeAsync(TIMEOUT);
    expect((outcome.error as FrameRequestError).code).toBe('timeout');
    const late = new FakeSlot('a');
    opening.resolve(late);
    await settle();
    expect(late.disposeCount).toBe(1);
    expect(pool.stats().slots).toBe(0);
  });
});

describe('decoder pool: dispose', () => {
  it('rejects queued and running requests as aborted, disposes every slot, and leaves no timer', async () => {
    const { run, slots, pool } = harness(1);
    const discarded: number[] = [];
    const work = deferred<number>();
    const running = outcomeOf(
      run('a', () => work.promise, { discard: (late) => discarded.push(late) }),
    );
    const queued = outcomeOf(run('b', () => Promise.resolve(2)));
    await settle();
    pool.dispose();
    pool.dispose();
    await settle();
    expect((running.error as FrameRequestError).code).toBe('aborted');
    expect((queued.error as FrameRequestError).code).toBe('aborted');
    expect(slots.map((slot) => slot.disposeCount)).toEqual([1]);
    expect(vi.getTimerCount()).toBe(0);
    work.resolve(9);
    await settle();
    expect(discarded).toEqual([9]);
    expect(pool.stats()).toEqual({ slots: 0, busy: 0, queued: 0 });
  });

  it('rejects every request after dispose', async () => {
    const { run, pool, opened } = harness();
    pool.dispose();
    await expect(run('a', () => Promise.resolve(1))).rejects.toMatchObject({ code: 'aborted' });
    expect(opened).toEqual([]);
  });

  it('disposes a slot that finishes opening after dispose', async () => {
    const { pool } = harness();
    const opening = deferred<FakeSlot>();
    const outcome = outcomeOf(
      pool.run({ key: 'a', open: () => opening.promise, work: () => Promise.resolve(1) }),
    );
    await settle();
    pool.dispose();
    const late = new FakeSlot('a');
    opening.resolve(late);
    await settle();
    expect((outcome.error as FrameRequestError).code).toBe('aborted');
    expect(late.disposeCount).toBe(1);
  });
});

describe('decoder pool: options', () => {
  it.each([0, 1.5, -1, Number.NaN])('rejects maxDecoders = %s', (maxDecoders) => {
    expect(() => createDecoderPool({ maxDecoders, requestTimeoutMs: 1 })).toThrow(RangeError);
  });

  it.each([0, -5, Number.NaN])('rejects requestTimeoutMs = %s', (requestTimeoutMs) => {
    expect(() => createDecoderPool({ maxDecoders: 1, requestTimeoutMs })).toThrow(RangeError);
  });
});

describe('decoder pool: seeded random requests', () => {
  it.each([1, 2, 3, 4, 5])(
    'settles everything and leaks no slot or result with seed %i',
    async (seed) => {
      const random = mulberry32(seed);
      const maxDecoders = 1 + Math.floor(random() * 3);
      const { pool, slots, run } = harness(maxDecoders);
      const produced = new Set<number>();
      const delivered = new Set<number>();
      const discarded = new Set<number>();
      const outcomes: ReturnType<typeof outcomeOf<number>>[] = [];
      let nextId = 0;

      for (let step = 0; step < 300; step += 1) {
        const id = nextId++;
        const behaviour = random();
        const controller = new AbortController();
        const promise = run(
          `k${Math.floor(random() * 4)}`,
          (_slot, signal) =>
            new Promise<number>((resolve, reject) => {
              if (behaviour < 0.1) return;
              const delay = Math.floor(random() * 1500);
              setTimeout(() => {
                if (behaviour < 0.2) reject(new Error('decode broke'));
                else if (behaviour < 0.3 && signal.aborted) {
                  reject(new FrameRequestError('aborted', 'stopped'));
                } else {
                  produced.add(id);
                  resolve(id);
                }
              }, delay);
            }),
          {
            signal: controller.signal,
            discard: (late) => discarded.add(late),
          },
        );
        const outcome = outcomeOf(promise);
        outcomes.push(outcome);
        promise.then(
          (value) => delivered.add(value),
          () => undefined,
        );
        if (random() < 0.15) controller.abort();
        expect(pool.stats().slots).toBeLessThanOrEqual(maxDecoders);
        await vi.advanceTimersByTimeAsync(Math.floor(random() * 400));
        expect(pool.stats().slots).toBeLessThanOrEqual(maxDecoders);
      }

      pool.dispose();
      await vi.runAllTimersAsync();
      expect(outcomes.every((outcome) => outcome.settled)).toBe(true);
      expect(vi.getTimerCount()).toBe(0);
      expect(slots.every((slot) => slot.disposeCount === 1)).toBe(true);
      expect(pool.stats()).toEqual({ slots: 0, busy: 0, queued: 0 });
      for (const id of produced) expect(delivered.has(id) !== discarded.has(id)).toBe(true);
      expect(delivered.size + discarded.size).toBe(produced.size);
    },
  );
});
