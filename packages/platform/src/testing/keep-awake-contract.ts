import type { KeepAwake } from '../index';
import { check, sameValue } from './contract';
import type { ContractSuite } from './contract';

export interface KeepAwakeSubject {
  readonly keepAwake: KeepAwake;
  /** Holds acquired and not released, where the platform shows it. */
  activeHolds?(): number;
}

function holdsAre(subject: KeepAwakeSubject, expected: number, what: string): void {
  if (subject.activeHolds) sameValue(subject.activeHolds(), expected, what);
}

export const keepAwakeContract: ContractSuite<KeepAwakeSubject> = {
  name: 'KeepAwake',
  cases: [
    {
      name: 'acquire gives a hold, or says why not',
      async run(subject) {
        const result = await subject.keepAwake.acquire();
        if (result.ok) {
          result.value.release();
          return;
        }
        check(
          result.failure.code === 'unsupported' || result.failure.code === 'permission-denied',
          `acquire failed with ${result.failure.code}`,
        );
      },
    },
    {
      name: 'a hold lasts until released',
      async run(subject) {
        const result = await subject.keepAwake.acquire();
        if (!result.ok) return;
        holdsAre(subject, 1, 'holds while held');
        result.value.release();
        holdsAre(subject, 0, 'holds after release');
      },
    },
    {
      name: 'overlapping holds are allowed and each is released on its own',
      async run(subject) {
        const first = await subject.keepAwake.acquire();
        const second = await subject.keepAwake.acquire();
        if (!first.ok || !second.ok) return;
        holdsAre(subject, 2, 'holds while both are held');
        first.value.release();
        holdsAre(subject, 1, 'holds after the first release');
        second.value.release();
        holdsAre(subject, 0, 'holds after both are released');
      },
    },
    {
      name: 'release is idempotent and does not release another hold',
      async run(subject) {
        const first = await subject.keepAwake.acquire();
        const second = await subject.keepAwake.acquire();
        if (!first.ok || !second.ok) return;
        first.value.release();
        first.value.release();
        holdsAre(subject, 1, 'holds after a double release');
        second.value.release();
        second.value.release();
        holdsAre(subject, 0, 'holds after both are released');
      },
    },
  ],
};
