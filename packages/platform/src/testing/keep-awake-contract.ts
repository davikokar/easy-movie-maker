import type { KeepAwake, KeepAwakeHold } from '../index';
import { failedWith, pause, sameValue, skip, succeeded } from './contract';
import type { ContractSuite } from './contract';

export interface KeepAwakeSubject {
  readonly keepAwake: KeepAwake;
  /** Whether the environment grants a screen wake lock: if so `acquire` must succeed, if not it must be `unsupported` or `permission-denied`. */
  readonly wakeLockSupported: boolean;
  /** Locks held and not released, where the platform shows it. */
  activeHolds?(): number;
  /** Ends every lock as a hidden page does, then shows the page again; where the platform can. */
  hideAndShowPage?(): Promise<void>;
}

const RENEWAL_WAIT_MS = 2000;

/** Prefixes of the reasons a case is skipped: a lost hook is told apart from an environment without a lock. */
const MISSING_HOOK = 'missing hook: ';
const NO_WAKE_LOCK = 'no wake lock: ';

function holdsOf(subject: KeepAwakeSubject): () => number {
  if (!subject.activeHolds) skip(`${MISSING_HOOK}the subject cannot show its active holds`);
  return subject.activeHolds;
}

function needsWakeLock(subject: KeepAwakeSubject): void {
  if (!subject.wakeLockSupported) skip(`${NO_WAKE_LOCK}the environment has none`);
}

async function acquireHold(subject: KeepAwakeSubject, what: string): Promise<KeepAwakeHold> {
  return succeeded(await subject.keepAwake.acquire(), what);
}

export const keepAwakeContract: ContractSuite<KeepAwakeSubject> = {
  name: 'KeepAwake',
  cases: [
    {
      name: 'acquire gives a hold where the environment has a wake lock, and unsupported or permission-denied where it has none',
      async run(subject) {
        const result = await subject.keepAwake.acquire();
        if (subject.wakeLockSupported) succeeded(result, 'acquire').release();
        else
          failedWith(result, ['unsupported', 'permission-denied'], 'acquire without a wake lock');
      },
    },
    {
      name: 'a hold lasts until released',
      async run(subject) {
        const activeHolds = holdsOf(subject);
        needsWakeLock(subject);
        const hold = await acquireHold(subject, 'acquire');
        sameValue(activeHolds(), 1, 'holds while held');
        hold.release();
        sameValue(activeHolds(), 0, 'holds after release');
      },
    },
    {
      name: 'overlapping holds are allowed and each is released on its own',
      async run(subject) {
        const activeHolds = holdsOf(subject);
        needsWakeLock(subject);
        const first = await acquireHold(subject, 'first acquire');
        const second = await acquireHold(subject, 'second acquire');
        sameValue(activeHolds(), 2, 'holds while both are held');
        first.release();
        sameValue(activeHolds(), 1, 'holds after the first release');
        second.release();
        sameValue(activeHolds(), 0, 'holds after both are released');
      },
    },
    {
      name: 'release is idempotent and does not release another hold',
      async run(subject) {
        const activeHolds = holdsOf(subject);
        needsWakeLock(subject);
        const first = await acquireHold(subject, 'first acquire');
        const second = await acquireHold(subject, 'second acquire');
        first.release();
        first.release();
        sameValue(activeHolds(), 1, 'holds after a double release');
        second.release();
        second.release();
        sameValue(activeHolds(), 0, 'holds after both are released');
      },
    },
    {
      name: 'a hold gets its lock back when the page is shown again after it was hidden',
      async run(subject) {
        const activeHolds = holdsOf(subject);
        if (!subject.hideAndShowPage) {
          skip(`${MISSING_HOOK}the subject cannot hide and show its page`);
        }
        needsWakeLock(subject);
        const hold = await acquireHold(subject, 'acquire');
        sameValue(activeHolds(), 1, 'holds while held');

        await subject.hideAndShowPage();
        const deadline = Date.now() + RENEWAL_WAIT_MS;
        while (activeHolds() !== 1 && Date.now() < deadline) await pause(20);

        sameValue(activeHolds(), 1, 'holds after the page was hidden and shown');
        hold.release();
        sameValue(activeHolds(), 0, 'holds after release');
      },
    },
  ],
};
