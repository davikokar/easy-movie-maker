import { serializeProject } from '@moviemaker/core';
import type { Project } from '@moviemaker/core';
import type { PlatformFailure, ProjectEntry } from '@moviemaker/platform';

import { selectGestureActive } from '../store/selectors';
import type { AppState, AppStateStore } from '../store/state';

/** The global clock and timers by default; fakes in tests. */
export interface SessionTimers {
  /** Milliseconds since 1970-01-01 UTC. */
  now(): number;
  setTimeout(callback: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
}

export const AUTOSAVE_INTERVAL_MS = 60_000;
export const AUTOSAVE_AFTER_ENTRY_MS = 5_000;

const AUTOSAVE_FAILED = 'autosave-failed';

/** What autosave asks of the recovery copy. */
export interface AutosaveCopy {
  /** Answers the failure, if any. `cancelled` is asked between the steps of the write. */
  write(
    text: string,
    file: ProjectEntry | undefined,
    cancelled: () => boolean,
  ): Promise<PlatformFailure | undefined>;
}

export interface AutosavePorts<P> {
  readonly store: AppStateStore<P>;
  readonly copy: AutosaveCopy;
  readonly timers: SessionTimers;
  /** Deletes the copy, for a document made clean again by an undo or a redo. */
  readonly deleteCopy: () => Promise<unknown>;
}

export interface Autosave {
  /** The copy is gone: the present revision counts as not yet autosaved. */
  copyRemoved(): void;
  /** Clears the timers and answers once the write in flight has settled; idempotent. */
  stop(): Promise<void>;
}

type Slot = 'interval' | 'afterEntry' | 'resume';

interface Armed {
  handle: unknown;
}

function presentOf<P>(state: AppState<P>): Project | undefined {
  return state.document?.history?.present;
}

// A document that was dirty and is clean again with the same clean revision was undone or redone;
// a Save, a New, or an Open gives a new clean revision.
function becameCleanByHistory<P>(state: AppState<P>, previous: AppState<P>): boolean {
  const before = previous.document;
  const after = state.document;
  return (
    before !== undefined &&
    after !== undefined &&
    before.dirty &&
    !after.dirty &&
    before.cleanRevision === after.cleanRevision
  );
}

export function createAutosave<P>(ports: AutosavePorts<P>): Autosave {
  const { store, copy, timers } = ports;
  const slots: Record<Slot, Armed | undefined> = {
    interval: undefined,
    afterEntry: undefined,
    resume: undefined,
  };
  // The present revision the copy holds, by identity.
  let autosaved: Project | undefined;
  let copyMayExist = false;
  // Counts the copy's removals, so a write started before one does not claim the copy afterwards.
  let removals = 0;
  let writing: Promise<void> | undefined;
  // A write came due while a gesture or a write was in progress.
  let due = false;
  let stopped = false;

  // The present revision to write: an editable, dirty document whose copy does not hold it yet.
  function revisionToWrite(): Project | undefined {
    const document = store.getState().document;
    if (document?.history === undefined || !document.dirty) return undefined;
    return document.history.present === autosaved ? undefined : document.history.present;
  }

  function clearSlot(slot: Slot): void {
    const armed = slots[slot];
    if (armed === undefined) return;
    slots[slot] = undefined;
    timers.clearTimeout(armed.handle);
  }

  function armSlot(slot: Slot, ms: number): void {
    if (slots[slot] !== undefined) return;
    const armed: Armed = { handle: undefined };
    slots[slot] = armed;
    armed.handle = timers.setTimeout(() => {
      slots[slot] = undefined;
      tick();
    }, ms);
  }

  function clearTimers(): void {
    clearSlot('interval');
    clearSlot('afterEntry');
    clearSlot('resume');
  }

  // Runs in a timer callback, never inside a store action.
  function tick(): void {
    if (stopped || revisionToWrite() === undefined) return;
    due = true;
    if (selectGestureActive(store.getState()) || writing !== undefined) return;
    startWrite();
  }

  function startWrite(): void {
    const present = revisionToWrite();
    if (present === undefined) return;
    due = false;
    clearSlot('interval');
    clearSlot('afterEntry');
    copyMayExist = true;
    const text = serializeProject(present);
    const file = store.getState().document?.file;
    const removalsAtStart = removals;
    writing = copy
      .write(text, file, () => stopped)
      .then((failure) => {
        settle(present, failure, removalsAtStart);
      });
  }

  function settle(
    present: Project,
    failure: PlatformFailure | undefined,
    removalsAtStart: number,
  ): void {
    writing = undefined;
    if (stopped) return;
    if (failure === undefined) {
      if (removals === removalsAtStart) autosaved = present;
      store.dismissDiagnostic(AUTOSAVE_FAILED);
    } else {
      store.reportDiagnostic({
        key: AUTOSAVE_FAILED,
        kind: 'document',
        code: AUTOSAVE_FAILED,
        message: `The recovery copy could not be written (${failure.code}): ${failure.message}`,
      });
    }
    if (revisionToWrite() === undefined) {
      due = false;
      return;
    }
    armSlot('interval', AUTOSAVE_INTERVAL_MS);
    if (due && !selectGestureActive(store.getState())) startWrite();
  }

  function onChange(state: AppState<P>, previous: AppState<P>): void {
    if (stopped) return;
    if (becameCleanByHistory(state, previous) && copyMayExist) void ports.deleteCopy();

    if (revisionToWrite() === undefined) {
      due = false;
      clearTimers();
      return;
    }
    armSlot('interval', AUTOSAVE_INTERVAL_MS);
    if (presentOf(state) !== presentOf(previous)) armSlot('afterEntry', AUTOSAVE_AFTER_ENTRY_MS);
    const gestureEnded = selectGestureActive(previous) && !selectGestureActive(state);
    if (gestureEnded && due) armSlot('resume', 0);
  }

  const unsubscribe = store.subscribe(onChange);

  return {
    copyRemoved() {
      autosaved = undefined;
      copyMayExist = false;
      removals += 1;
      if (stopped || revisionToWrite() === undefined) return;
      armSlot('interval', AUTOSAVE_INTERVAL_MS);
    },

    stop() {
      stopped = true;
      unsubscribe();
      clearTimers();
      return writing ?? Promise.resolve();
    },
  };
}
