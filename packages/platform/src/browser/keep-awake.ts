import type { KeepAwake, KeepAwakeHold, PlatformFailure } from '../index';
import { failureOf } from './opfs';

/** What of a `WakeLockSentinel` is read. */
export interface WakeLockSentinelLike {
  /** True once the browser (a hidden page) or `release()` ended the lock. */
  readonly released: boolean;
  release(): Promise<void>;
}

export interface WakeLockLike {
  request(type: 'screen'): Promise<WakeLockSentinelLike>;
}

export interface PageVisibility {
  isVisible(): boolean;
  /** Calls `listener` whenever the page is shown or hidden; returns how to stop. */
  subscribe(listener: () => void): () => void;
}

export interface BrowserKeepAwakeOptions {
  /** `navigator.wakeLock`, or nothing where the browser has none. */
  readonly wakeLock?: () => WakeLockLike | undefined;
  readonly visibility?: PageVisibility;
}

const defaultWakeLock = (): WakeLockLike | undefined =>
  typeof navigator === 'undefined' ? undefined : navigator.wakeLock;

const defaultVisibility: PageVisibility = {
  isVisible: () => typeof document === 'undefined' || document.visibilityState === 'visible',
  subscribe(listener) {
    document.addEventListener('visibilitychange', listener);
    return () => document.removeEventListener('visibilitychange', listener);
  },
};

function requestFailureOf(error: unknown): PlatformFailure {
  if (error instanceof DOMException && error.name === 'NotAllowedError') {
    return { code: 'permission-denied', message: `${error.name}: ${error.message}` };
  }
  return failureOf(error);
}

/** The Screen Wake Lock API; a lock the browser drops when the page is hidden is requested again when it is shown. */
export function createBrowserKeepAwake(options: BrowserKeepAwakeOptions = {}): KeepAwake {
  const getWakeLock = options.wakeLock ?? defaultWakeLock;
  const visibility = options.visibility ?? defaultVisibility;

  return {
    async acquire() {
      const wakeLock = getWakeLock();
      if (!wakeLock) {
        return {
          ok: false,
          failure: { code: 'unsupported', message: 'The browser has no Screen Wake Lock API' },
        };
      }
      let sentinel: WakeLockSentinelLike;
      try {
        sentinel = await wakeLock.request('screen');
      } catch (error) {
        return { ok: false, failure: requestFailureOf(error) };
      }

      let held = true;
      let renewing = false;
      const release = (): void => {
        if (!held) return;
        held = false;
        stopWatching();
        void sentinel.release().catch(() => undefined);
      };

      const renew = async (): Promise<void> => {
        if (!held || renewing || !visibility.isVisible() || !sentinel.released) return;
        renewing = true;
        try {
          const renewed = await wakeLock.request('screen');
          if (held) sentinel = renewed;
          else await renewed.release();
        } catch {
          // Still held: the next time the page is shown tries again.
        } finally {
          renewing = false;
        }
      };
      const stopWatching = visibility.subscribe(() => void renew());

      const hold: KeepAwakeHold = { release };
      return { ok: true, value: hold };
    },
  };
}
