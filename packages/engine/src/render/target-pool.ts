import type { BackendTarget, RenderBackend } from '../backend/index';

/** Two targets of one size that are never the same: passes read one and write the other, then swap (architecture 8.3). */
export interface PingPong {
  readonly read: BackendTarget;
  readonly write: BackendTarget;
  swap(): void;
}

export interface TargetPool {
  /** A free target of this size, or a new one; never one that is already handed out. */
  acquire(width: number, height: number): BackendTarget;
  /** Throws for a target that is not handed out. */
  release(target: BackendTarget): void;
  acquirePair(width: number, height: number): PingPong;
  releasePair(pair: PingPong): void;
  /** Deletes the free targets of other sizes; a target of another size that is handed out now is deleted when it comes back. */
  keepOnly(width: number, height: number): void;
  /** B9: deletes the free targets that no one acquired since the last call, so odd sizes do not pile up. */
  endFrame(): void;
  /** Forgets every target without deleting it: the context that owned them is gone. */
  invalidate(): void;
  /** Targets the pool owns, free or handed out. */
  readonly count: number;
  readonly handedOut: number;
}

type PoolBackend = Pick<RenderBackend, 'createTarget' | 'deleteTarget'>;

export function createTargetPool(backend: PoolBackend): TargetPool {
  let free: BackendTarget[] = [];
  let out = new Set<BackendTarget>();
  // Handed out when a size change came: deleted when it comes back.
  let stale = new Set<BackendTarget>();
  let usedSinceEndOfFrame = new Set<BackendTarget>();

  const acquire = (width: number, height: number): BackendTarget => {
    const index = free.findIndex((target) => target.width === width && target.height === height);
    const target = index >= 0 ? free.splice(index, 1)[0]! : backend.createTarget(width, height);
    out.add(target);
    usedSinceEndOfFrame.add(target);
    return target;
  };

  const release = (target: BackendTarget): void => {
    if (!out.delete(target)) throw new Error('the target is not handed out by this pool');
    if (stale.delete(target)) backend.deleteTarget(target);
    else free.push(target);
  };

  return {
    acquire,
    release,

    acquirePair(width, height) {
      let read = acquire(width, height);
      let write: BackendTarget;
      try {
        write = acquire(width, height);
      } catch (error) {
        release(read);
        throw error;
      }
      return {
        get read() {
          return read;
        },
        get write() {
          return write;
        },
        swap() {
          [read, write] = [write, read];
        },
      };
    },

    releasePair(pair) {
      release(pair.read);
      release(pair.write);
    },

    keepOnly(width, height) {
      const isCurrentSize = (target: BackendTarget) =>
        target.width === width && target.height === height;
      const dropped = free.filter((target) => !isCurrentSize(target));
      free = free.filter(isCurrentSize);
      for (const target of out) if (!isCurrentSize(target)) stale.add(target);
      for (const target of dropped) backend.deleteTarget(target);
    },

    endFrame() {
      const unused = free.filter((target) => !usedSinceEndOfFrame.has(target));
      free = free.filter((target) => usedSinceEndOfFrame.has(target));
      usedSinceEndOfFrame = new Set();
      for (const target of unused) backend.deleteTarget(target);
    },

    invalidate() {
      free = [];
      out = new Set();
      stale = new Set();
      usedSinceEndOfFrame = new Set();
    },

    get count() {
      return free.length + out.size;
    },

    get handedOut() {
      return out.size;
    },
  };
}
