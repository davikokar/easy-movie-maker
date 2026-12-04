import type { KeepAwake, PlatformFailureCode } from '../index';
import { tick } from './memory-files';

export interface FakeKeepAwake extends KeepAwake {
  /** Holds acquired and not yet released. */
  activeHolds(): number;
  /** The next `acquire` fails with this code (the browser has no wake lock, or refused it). */
  failNext(code: 'unsupported' | 'permission-denied'): void;
}

export function createFakeKeepAwake(): FakeKeepAwake {
  const active = new Set<object>();
  let failure: PlatformFailureCode | undefined;

  return {
    activeHolds: () => active.size,

    failNext(code) {
      failure = code;
    },

    async acquire() {
      await tick();
      if (failure) {
        const code = failure;
        failure = undefined;
        return { ok: false, failure: { code, message: `The wake lock failed: ${code}` } };
      }
      const token = {};
      active.add(token);
      return { ok: true, value: { release: () => void active.delete(token) } };
    },
  };
}
