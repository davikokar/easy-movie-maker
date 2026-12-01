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
  /** Deletes the free targets of other sizes; a target of another size is deleted when it comes back. */
  keepOnly(width: number, height: number): void;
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
  let size: { width: number; height: number } | undefined;

  const isCurrentSize = (target: BackendTarget) =>
    size === undefined || (target.width === size.width && target.height === size.height);

  const acquire = (width: number, height: number): BackendTarget => {
    const index = free.findIndex((target) => target.width === width && target.height === height);
    const target = index >= 0 ? free.splice(index, 1)[0]! : backend.createTarget(width, height);
    out.add(target);
    return target;
  };

  const release = (target: BackendTarget): void => {
    if (!out.delete(target)) throw new Error('the target is not handed out by this pool');
    if (isCurrentSize(target)) free.push(target);
    else backend.deleteTarget(target);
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
      size = { width, height };
      const [kept, dropped] = [
        free.filter((target) => isCurrentSize(target)),
        free.filter((target) => !isCurrentSize(target)),
      ];
      free = kept;
      for (const target of dropped) backend.deleteTarget(target);
    },

    invalidate() {
      free = [];
      out = new Set();
    },

    get count() {
      return free.length + out.size;
    },

    get handedOut() {
      return out.size;
    },
  };
}
