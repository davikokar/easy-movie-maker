import type { KeepAwake, PlatformFailureCode } from '../index';
import { tick } from './memory-files';

export interface FakeKeepAwake extends KeepAwake {
  /** Locks held now: a hold whose lock a hidden page dropped does not count until the page is shown. */
  activeHolds(): number;
  /** The next `acquire` fails with this code (the browser has no wake lock, or refused it). */
  failNext(code: 'unsupported' | 'permission-denied'): void;
  /** The page is hidden: the platform drops every lock. */
  hidePage(): void;
  /** The page is shown: every hold not released gets its lock back. */
  showPage(): void;
}

interface FakeHold {
  released: boolean;
  locked: boolean;
}

export function createFakeKeepAwake(): FakeKeepAwake {
  const holds = new Set<FakeHold>();
  let failure: PlatformFailureCode | undefined;
  let visible = true;

  return {
    activeHolds: () => [...holds].filter((hold) => hold.locked).length,

    failNext(code) {
      failure = code;
    },

    hidePage() {
      visible = false;
      for (const hold of holds) hold.locked = false;
    },

    showPage() {
      visible = true;
      for (const hold of holds) hold.locked = !hold.released;
    },

    async acquire() {
      await tick();
      if (failure) {
        const code = failure;
        failure = undefined;
        return { ok: false, failure: { code, message: `The wake lock failed: ${code}` } };
      }
      const hold: FakeHold = { released: false, locked: visible };
      holds.add(hold);
      return {
        ok: true,
        value: {
          release() {
            hold.released = true;
            hold.locked = false;
          },
        },
      };
    },
  };
}
