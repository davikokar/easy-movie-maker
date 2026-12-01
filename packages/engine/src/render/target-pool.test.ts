import { describe, expect, it } from 'vitest';

import type { BackendTarget } from '../backend/index';
import { createTargetPool } from './index';

interface FakeTarget extends BackendTarget {
  readonly id: number;
}

// A backend that numbers its targets and remembers what it created and deleted.
const makeBackend = (failOnCreate?: number) => {
  const created: FakeTarget[] = [];
  const deleted: BackendTarget[] = [];
  return {
    created,
    deleted,
    createTarget(width: number, height: number): BackendTarget {
      if (created.length + 1 === failOnCreate) throw new Error('out of memory');
      const target: FakeTarget = { id: created.length + 1, width, height };
      created.push(target);
      return target;
    },
    deleteTarget(target: BackendTarget) {
      deleted.push(target);
    },
  };
};

describe('the target pool (B3)', () => {
  it('creates a target when none is free and reuses a released one of the same size', () => {
    const backend = makeBackend();
    const pool = createTargetPool(backend);

    const first = pool.acquire(640, 360);
    pool.release(first);
    const second = pool.acquire(640, 360);

    expect(second).toBe(first);
    expect(backend.created).toHaveLength(1);
  });

  it('never hands out a target that is already handed out', () => {
    const pool = createTargetPool(makeBackend());

    const handed = [pool.acquire(64, 64), pool.acquire(64, 64), pool.acquire(64, 64)];

    expect(new Set(handed).size).toBe(3);
    expect(pool.handedOut).toBe(3);
    expect(pool.count).toBe(3);
  });

  it('does not reuse a target of another size', () => {
    const backend = makeBackend();
    const pool = createTargetPool(backend);
    pool.release(pool.acquire(64, 64));

    const other = pool.acquire(64, 32);

    expect(other).toMatchObject({ width: 64, height: 32 });
    expect(backend.created).toHaveLength(2);
  });

  it('throws when a target is released twice', () => {
    const pool = createTargetPool(makeBackend());
    const target = pool.acquire(64, 64);
    pool.release(target);

    expect(() => pool.release(target)).toThrow('not handed out');
  });

  it('throws when a target the pool never made is released', () => {
    const pool = createTargetPool(makeBackend());

    expect(() => pool.release({ width: 64, height: 64 })).toThrow('not handed out');
  });

  it('gives a ping-pong pair whose read and write targets are never the same, also after swaps', () => {
    const pool = createTargetPool(makeBackend());
    const pair = pool.acquirePair(64, 64);
    const [firstRead, firstWrite] = [pair.read, pair.write];

    const sameAfter = [pair.read === pair.write];
    pair.swap();
    sameAfter.push(pair.read === pair.write);
    pair.swap();
    sameAfter.push(pair.read === pair.write);

    expect(sameAfter).toEqual([false, false, false]);
    expect(pair.read).toBe(firstRead);
    expect(pair.write).toBe(firstWrite);
    pair.swap();
    expect([pair.read, pair.write]).toEqual([firstWrite, firstRead]);
  });

  it('frees both targets of a pair, whichever way round they are, for the next pair', () => {
    const backend = makeBackend();
    const pool = createTargetPool(backend);
    const pair = pool.acquirePair(64, 64);
    pair.swap();
    pool.releasePair(pair);

    const next = pool.acquirePair(64, 64);

    expect(backend.created).toHaveLength(2);
    expect(new Set([next.read, next.write])).toEqual(new Set(backend.created));
    expect(pool.handedOut).toBe(2);
  });

  it('gives back the first target of a pair when the second cannot be created', () => {
    const backend = makeBackend(2);
    const pool = createTargetPool(backend);

    expect(() => pool.acquirePair(64, 64)).toThrow('out of memory');

    expect(pool.handedOut).toBe(0);
    expect(pool.count).toBe(1);
  });

  it('deletes the free targets of other sizes on a size change and keeps those of the new size', () => {
    const backend = makeBackend();
    const pool = createTargetPool(backend);
    const small = pool.acquire(64, 64);
    const large = pool.acquire(128, 128);
    pool.release(small);
    pool.release(large);

    pool.keepOnly(128, 128);

    expect(backend.deleted).toEqual([small]);
    expect(pool.count).toBe(1);
    expect(pool.acquire(128, 128)).toBe(large);
  });

  it('deletes a target of the old size when it comes back after a size change', () => {
    const backend = makeBackend();
    const pool = createTargetPool(backend);
    const old = pool.acquire(64, 64);

    pool.keepOnly(128, 128);
    pool.release(old);

    expect(backend.deleted).toEqual([old]);
    expect(pool.count).toBe(0);
  });

  it('forgets every target on invalidate and deletes nothing, because the context that owned them is gone', () => {
    const backend = makeBackend();
    const pool = createTargetPool(backend);
    const free = pool.acquire(64, 64);
    pool.release(free);
    const out = pool.acquire(64, 64);
    const second = pool.acquire(64, 64);

    pool.invalidate();

    expect(backend.deleted).toEqual([]);
    expect([pool.count, pool.handedOut]).toEqual([0, 0]);
    expect(() => pool.release(second)).toThrow('not handed out');
    expect(pool.acquire(64, 64)).not.toBe(out);
    expect(backend.created).toHaveLength(3);
  });

  it('keeps a constant number of targets over 100 frames', () => {
    const backend = makeBackend();
    const pool = createTargetPool(backend);
    const counts = new Set<number>();

    for (let frame = 0; frame < 100; frame++) {
      const pair = pool.acquirePair(640, 360);
      counts.add(pool.count);
      pool.releasePair(pair);
    }

    expect([...counts]).toEqual([2]);
    expect(backend.created).toHaveLength(2);
    expect(backend.deleted).toEqual([]);
  });

  it('keeps a free target of another size for the next frame when it was used in this one (B9)', () => {
    const backend = makeBackend();
    const pool = createTargetPool(backend);
    pool.keepOnly(128, 128);
    const source = pool.acquire(64, 32);
    pool.release(source);

    pool.endFrame();

    expect(backend.deleted).toEqual([]);
    expect(pool.acquire(64, 32)).toBe(source);
  });

  it('deletes a free target that no one acquired since the last endFrame (B9)', () => {
    const backend = makeBackend();
    const pool = createTargetPool(backend);
    const output = pool.acquire(128, 128);
    const odd = pool.acquire(64, 32);
    pool.release(output);
    pool.release(odd);
    pool.endFrame();

    pool.release(pool.acquire(128, 128));
    pool.endFrame();

    expect(backend.deleted).toEqual([odd]);
    expect(pool.count).toBe(1);
  });

  it('does not delete a target that is still handed out at endFrame', () => {
    const backend = makeBackend();
    const pool = createTargetPool(backend);
    const held = pool.acquire(64, 32);
    pool.endFrame();
    pool.endFrame();

    pool.release(held);

    expect(backend.deleted).toEqual([]);
    expect(pool.count).toBe(1);
  });

  it('keeps a constant number of targets over 100 frames that change the source size every 10 frames (B9)', () => {
    const backend = makeBackend();
    const pool = createTargetPool(backend);
    pool.keepOnly(128, 128);

    for (let frame = 0; frame < 100; frame++) {
      const output = pool.acquire(128, 128);
      const source = pool.acquire(10 + Math.floor(frame / 10), 20);
      pool.release(source);
      pool.release(output);
      pool.endFrame();
      expect(pool.count).toBeLessThanOrEqual(2);
    }

    expect(pool.handedOut).toBe(0);
  });
});
