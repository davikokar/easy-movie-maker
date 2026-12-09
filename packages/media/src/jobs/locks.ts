/** What of `navigator.locks` is used; structural, so tests inject a fake and the public types name none. */
export interface LockManagerLike {
  request(
    name: string,
    options: {
      mode?: 'shared' | 'exclusive';
      ifAvailable?: boolean;
      signal?: AbortSignal;
    },
    callback: (lock: unknown) => unknown,
  ): Promise<unknown>;
}

/** The lock manager, or `undefined` where there is none. */
export type LockManagerProvider = () => LockManagerLike | undefined;

export const defaultLockManager: LockManagerProvider = () =>
  typeof navigator !== 'undefined' && typeof navigator.locks?.request === 'function'
    ? navigator.locks
    : undefined;

export interface LockHold {
  release(): void;
}

/** Holds the shared lock `name` until `release`; `undefined` where there is no manager or the request fails or is aborted. */
export function holdSharedLock(
  locks: LockManagerLike | undefined,
  name: string,
  signal?: AbortSignal,
): Promise<LockHold | undefined> {
  if (!locks) return Promise.resolve(undefined);
  return new Promise((resolve) => {
    let release = (): void => undefined;
    const released = new Promise<void>((done) => {
      release = done;
    });
    try {
      locks
        .request(name, { mode: 'shared', ...(signal ? { signal } : {}) }, () => {
          resolve({ release });
          return released;
        })
        .catch(() => resolve(undefined));
    } catch {
      resolve(undefined);
    }
  });
}

/** Runs `task` only while holding the exclusive lock `name`; `undefined` when another context holds it or there is no manager. */
export async function runIfUnlocked<T>(
  locks: LockManagerLike | undefined,
  name: string,
  task: () => Promise<T>,
): Promise<T | undefined> {
  if (!locks) return undefined;
  const outcome: { value?: T; thrown?: { error: unknown } } = {};
  try {
    await locks.request(name, { mode: 'exclusive', ifAvailable: true }, async (lock) => {
      if (!lock) return;
      try {
        outcome.value = await task();
      } catch (error) {
        outcome.thrown = { error };
      }
    });
  } catch {
    return undefined;
  }
  if (outcome.thrown) throw outcome.thrown.error;
  return outcome.value;
}
