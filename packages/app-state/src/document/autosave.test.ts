import { describe, expect, it } from 'vitest';

import { asAssetId, asClipId, serializeProject } from '@moviemaker/core';
import type { CommandResult, PhotoAsset, Project } from '@moviemaker/core';
import type { PlatformFailure, ProjectEntry } from '@moviemaker/platform';

import type { AppState } from '../store/state';
import { createAppStateStore } from '../store/store';
import type { InternalAppStateStore } from '../store/store';
import { AUTOSAVE_AFTER_ENTRY_MS, AUTOSAVE_INTERVAL_MS, createAutosave } from './autosave';
import type { Autosave, AutosaveCopy, SessionTimers } from './autosave';

const S = 1_000_000;

interface Profile {
  readonly tag: string;
}

type Store = InternalAppStateStore<Profile>;

const savedEntry: ProjectEntry = {
  location: 'memory:projects/trip.mmproj',
  name: 'trip.mmproj',
  modified: 7,
};

function projectNamed(name: string): Project {
  const photo: PhotoAsset = {
    id: asAssetId('photo-1'),
    fingerprint: `fp1-1000-${'a'.repeat(64)}`,
    fileName: 'photo-1.jpg',
    locations: { windows: 'C:\\media\\photo-1.jpg' },
    kind: 'photo',
    metadata: { mimeType: 'image/jpeg', width: 4000, height: 3000, orientation: 1 },
  };
  return {
    schemaVersion: 1,
    id: 'project-autosave-tests',
    name,
    canvas: { aspect: { w: 16, h: 9 }, background: 'black' },
    defaultFit: 'fit',
    assets: { [photo.id]: photo },
    sequence: [
      {
        kind: 'photo',
        id: asClipId('clip-1'),
        assetId: photo.id,
        duration: 4 * S,
        rotation: 0,
        effects: [],
      },
    ],
    captions: [],
    music: [{ id: 'music-1', volume: 1, clips: [] }],
    narration: { volume: 1, clips: [] },
    ducking: { enabled: true, amount: 0.25 },
  };
}

function renaming(name: string): (project: Project) => CommandResult {
  return (project) => ({ ok: true, project: { ...project, name }, notices: [], created: [] });
}

function edit(store: Store, name: string): void {
  expect(store.execute('trim-clip', renaming(name)).ok).toBe(true);
}

/** Resolves the promises a write or a timer callback left behind. */
async function settle(): Promise<void> {
  for (let turn = 0; turn < 40; turn += 1) await Promise.resolve();
}

interface FakeTimers extends SessionTimers {
  /** Runs the timers that fall due within `ms`, in order, settling after each. */
  advance(ms: number): Promise<void>;
  /** Moves the clock `now()` reads, not the timers. */
  setNow(value: number): void;
  readonly pending: () => number;
  readonly nowReads: () => number;
}

function createFakeTimers(start = 1_700_000_000_000): FakeTimers {
  let wall = start;
  let elapsed = 0;
  let reads = 0;
  let nextId = 1;
  const timers = new Map<number, { readonly due: number; readonly callback: () => void }>();

  return {
    now() {
      reads += 1;
      return wall;
    },
    setTimeout(callback, ms) {
      const id = nextId++;
      timers.set(id, { due: elapsed + ms, callback });
      return id;
    },
    clearTimeout(handle) {
      timers.delete(handle as number);
    },
    async advance(ms) {
      const target = elapsed + ms;
      for (;;) {
        const next = [...timers]
          .filter(([, timer]) => timer.due <= target)
          .sort(([idA, a], [idB, b]) => a.due - b.due || idA - idB)[0];
        if (next === undefined) break;
        const [id, timer] = next;
        timers.delete(id);
        wall += timer.due - elapsed;
        elapsed = timer.due;
        timer.callback();
        await settle();
      }
      wall += target - elapsed;
      elapsed = target;
      await settle();
    },
    setNow(value) {
      wall = value;
    },
    pending: () => timers.size,
    nowReads: () => reads,
  };
}

interface StubWrite {
  readonly text: string;
  readonly file: ProjectEntry | undefined;
}

interface StubCopy extends AutosaveCopy {
  readonly writes: StubWrite[];
  readonly concurrent: () => number;
  readonly maxConcurrent: () => number;
  /** The next writes wait until `release` is called. */
  hold(): () => void;
  /** The next write answers this failure, once each. */
  readonly failures: PlatformFailure[];
  readonly cancelledAtEnd: () => boolean | undefined;
}

function createStubCopy(): StubCopy {
  const writes: StubWrite[] = [];
  const failures: PlatformFailure[] = [];
  let inFlight = 0;
  let maxInFlight = 0;
  let gate: Promise<void> | undefined;
  let lastCancelled: boolean | undefined;

  return {
    writes,
    failures,
    concurrent: () => inFlight,
    maxConcurrent: () => maxInFlight,
    cancelledAtEnd: () => lastCancelled,
    hold() {
      let release = (): void => undefined;
      gate = new Promise<void>((resolve) => {
        release = () => {
          gate = undefined;
          resolve();
        };
      });
      return release;
    },
    async write(text, file, cancelled) {
      writes.push({ text, file });
      inFlight += 1;
      maxInFlight = Math.max(maxInFlight, inFlight);
      if (gate !== undefined) await gate;
      inFlight -= 1;
      lastCancelled = cancelled();
      return failures.shift();
    },
  };
}

interface Setup {
  readonly timers: FakeTimers;
  readonly store: Store;
  readonly copy: StubCopy;
  readonly autosave: Autosave;
  readonly deletions: { count: number };
}

function setup(): Setup {
  const timers = createFakeTimers();
  const store = createAppStateStore<Profile>();
  const copy = createStubCopy();
  const deletions = { count: 0 };
  const autosave = createAutosave({
    store,
    copy,
    timers,
    deleteCopy: () => {
      deletions.count += 1;
      return Promise.resolve();
    },
  });
  return { timers, store, copy, autosave, deletions };
}

/** A clean, editable document opened from a saved file. */
function openClean(store: Store, name = 'Trip'): Project {
  const project = projectNamed(name);
  store.setDocument({ project, file: savedEntry, clean: true });
  return project;
}

function presentOf(store: Store): Project {
  const history = store.getState().document?.history;
  if (history === undefined) throw new Error('expected an editable document');
  return history.present;
}

function diagnosticCodes(state: AppState<Profile>): string[] {
  return state.diagnostics.map((diagnostic) => diagnostic.code);
}

const FAILURE: PlatformFailure = { code: 'io-error', message: 'refused' };

describe('when autosave writes nothing (AS3, RO4, RC6)', () => {
  it('writes nothing without a document', async () => {
    const { timers, copy } = setup();

    await timers.advance(10 * AUTOSAVE_INTERVAL_MS);

    expect(copy.writes).toEqual([]);
    expect(timers.pending()).toBe(0);
  });

  it('writes nothing for a clean document, and sets no timer for it', async () => {
    const { timers, store, copy } = setup();
    openClean(store);

    await timers.advance(10 * AUTOSAVE_INTERVAL_MS);

    expect(copy.writes).toEqual([]);
    expect(timers.pending()).toBe(0);
  });

  it('writes nothing for a read-only document, whatever the time and the selection', async () => {
    const { timers, store, copy } = setup();
    const reason = { code: 'newer-schema-version', fileVersion: 2, supportedVersion: 1 } as const;
    store.setDocument({
      project: projectNamed('Newer'),
      readOnly: reason,
      file: savedEntry,
      clean: true,
    });

    store.select([asClipId('clip-1')]);
    await timers.advance(2 * AUTOSAVE_INTERVAL_MS);

    expect(copy.writes).toEqual([]);
    expect(timers.pending()).toBe(0);
  });

  it('writes nothing when an edit is undone before the write comes due, and drops the timers', async () => {
    const { timers, store, copy } = setup();
    openClean(store);

    edit(store, 'Edited');
    store.undo();
    await timers.advance(2 * AUTOSAVE_INTERVAL_MS);

    expect(copy.writes).toEqual([]);
    expect(timers.pending()).toBe(0);
  });

  it('writes nothing for a present revision the copy already holds', async () => {
    const { timers, store, copy } = setup();
    openClean(store);
    edit(store, 'Edited');
    await timers.advance(AUTOSAVE_AFTER_ENTRY_MS);

    await timers.advance(10 * AUTOSAVE_INTERVAL_MS);

    expect(copy.writes).toHaveLength(1);
    expect(timers.pending()).toBe(0);
  });

  it('writes nothing after the document is closed before the write comes due', async () => {
    const { timers, store, copy } = setup();
    openClean(store);
    edit(store, 'Edited');

    store.setDocument(undefined);
    await timers.advance(2 * AUTOSAVE_INTERVAL_MS);

    expect(copy.writes).toEqual([]);
    expect(timers.pending()).toBe(0);
  });

  it('writes nothing after the document was saved before the write comes due', async () => {
    const { timers, store, copy } = setup();
    openClean(store);
    edit(store, 'Edited');

    store.markSaved(savedEntry, presentOf(store));
    await timers.advance(2 * AUTOSAVE_INTERVAL_MS);

    expect(copy.writes).toEqual([]);
    expect(timers.pending()).toBe(0);
  });
});

describe('after a new history entry (AS2, AS7)', () => {
  it('writes 5 000 ms later, not before: the serialised present revision, with the document’s file', async () => {
    const { timers, store, copy } = setup();
    openClean(store);
    edit(store, 'Edited');

    await timers.advance(AUTOSAVE_AFTER_ENTRY_MS - 1);
    expect(copy.writes).toEqual([]);
    await timers.advance(1);

    expect(copy.writes).toEqual([{ text: serializeProject(presentOf(store)), file: savedEntry }]);
  });

  it('is not moved by later changes inside the window: one write, of the latest revision', async () => {
    const { timers, store, copy } = setup();
    openClean(store);
    edit(store, 'First');
    await timers.advance(3_000);
    edit(store, 'Second');
    await timers.advance(1_000);
    edit(store, 'Third');

    await timers.advance(999);
    expect(copy.writes).toEqual([]);
    await timers.advance(1);

    expect(copy.writes.map((write) => write.text)).toEqual([serializeProject(presentOf(store))]);
    expect(presentOf(store).name).toBe('Third');
  });

  it('starts at most one write per 5 000 ms: a change right after a write waits its own 5 000 ms', async () => {
    const { timers, store, copy } = setup();
    openClean(store);
    edit(store, 'First');
    await timers.advance(AUTOSAVE_AFTER_ENTRY_MS);
    edit(store, 'Second');

    await timers.advance(AUTOSAVE_AFTER_ENTRY_MS - 1);
    expect(copy.writes).toHaveLength(1);
    await timers.advance(1);

    expect(copy.writes).toHaveLength(2);
  });

  it('counts an undo and a redo as new entries', async () => {
    const { timers, store, copy } = setup();
    openClean(store);
    edit(store, 'First');
    edit(store, 'Second');
    await timers.advance(AUTOSAVE_AFTER_ENTRY_MS);

    store.undo();
    await timers.advance(AUTOSAVE_AFTER_ENTRY_MS);
    store.redo();
    await timers.advance(AUTOSAVE_AFTER_ENTRY_MS);

    expect(copy.writes.map((write) => write.text.includes('"Second"'))).toEqual([
      true,
      false,
      true,
    ]);
  });

  it('writes a restored document, dirty from the start, 5 000 ms after it opens', async () => {
    const { timers, store, copy } = setup();

    store.setDocument({ project: projectNamed('Restored'), file: undefined, clean: false });
    await timers.advance(AUTOSAVE_AFTER_ENTRY_MS);

    expect(copy.writes).toEqual([{ text: serializeProject(presentOf(store)), file: undefined }]);
  });

  it('starts nothing inside the store action that made the entry', async () => {
    const { store, copy } = setup();
    openClean(store);

    edit(store, 'Edited');
    store.beginGesture();
    store.updateGesture(renaming('Transient'));
    store.commitGesture('trim-clip');

    expect(copy.writes).toEqual([]);
    await settle();
    expect(copy.writes).toEqual([]);
  });
});

describe('at the interval, and after a failure (AS1, AS8)', () => {
  it('retries a failed write 60 000 ms after it, and not before', async () => {
    const { timers, store, copy } = setup();
    openClean(store);
    copy.failures.push(FAILURE);
    edit(store, 'Edited');
    await timers.advance(AUTOSAVE_AFTER_ENTRY_MS);
    expect(copy.writes).toHaveLength(1);

    await timers.advance(AUTOSAVE_INTERVAL_MS - 1);
    expect(copy.writes).toHaveLength(1);
    await timers.advance(1);

    expect(copy.writes).toHaveLength(2);
    expect(copy.writes[1]?.text).toBe(serializeProject(presentOf(store)));
  });

  it('keeps retrying every 60 000 ms until a write succeeds, then stops', async () => {
    const { timers, store, copy } = setup();
    openClean(store);
    copy.failures.push(FAILURE, FAILURE);
    edit(store, 'Edited');

    await timers.advance(AUTOSAVE_AFTER_ENTRY_MS);
    await timers.advance(AUTOSAVE_INTERVAL_MS);
    await timers.advance(AUTOSAVE_INTERVAL_MS);
    await timers.advance(10 * AUTOSAVE_INTERVAL_MS);

    expect(copy.writes).toHaveLength(3);
    expect(timers.pending()).toBe(0);
  });

  it('reports one autosave-failed diagnostic of kind document, replaced at each retry', async () => {
    const { timers, store, copy } = setup();
    openClean(store);
    copy.failures.push(FAILURE, FAILURE);
    edit(store, 'Edited');

    await timers.advance(AUTOSAVE_AFTER_ENTRY_MS);
    await timers.advance(AUTOSAVE_INTERVAL_MS);

    const diagnostics = store.getState().diagnostics;
    expect(diagnostics).toHaveLength(1);
    expect(diagnostics[0]).toMatchObject({ kind: 'document', code: 'autosave-failed' });
  });

  it('dismisses the diagnostic when a later write succeeds', async () => {
    const { timers, store, copy } = setup();
    openClean(store);
    copy.failures.push(FAILURE);
    edit(store, 'Edited');
    await timers.advance(AUTOSAVE_AFTER_ENTRY_MS);
    expect(diagnosticCodes(store.getState())).toEqual(['autosave-failed']);

    await timers.advance(AUTOSAVE_INTERVAL_MS);

    expect(diagnosticCodes(store.getState())).toEqual([]);
  });

  it('writes a change made after a failure at its own 5 000 ms, with the newer revision', async () => {
    const { timers, store, copy } = setup();
    openClean(store);
    copy.failures.push(FAILURE);
    edit(store, 'First');
    await timers.advance(AUTOSAVE_AFTER_ENTRY_MS);

    edit(store, 'Second');
    await timers.advance(AUTOSAVE_AFTER_ENTRY_MS);

    expect(copy.writes).toHaveLength(2);
    expect(copy.writes[1]?.text).toBe(serializeProject(presentOf(store)));
  });
});

describe('during a gesture (AS4, AS5, AS7)', () => {
  function gestureOverDueWrite(): Setup & { readonly committed: Project } {
    const context = setup();
    openClean(context.store);
    edit(context.store, 'Committed');
    const committed = presentOf(context.store);
    context.store.beginGesture();
    context.store.updateGesture(renaming('Transient'));
    return { ...context, committed };
  }

  it('starts no write while the gesture is open, however long it lasts', async () => {
    const { timers, copy } = gestureOverDueWrite();

    await timers.advance(AUTOSAVE_AFTER_ENTRY_MS);
    await timers.advance(5 * AUTOSAVE_INTERVAL_MS);

    expect(copy.writes).toEqual([]);
  });

  it('starts the due write when the gesture is committed, of the committed revision', async () => {
    const { timers, store, copy } = gestureOverDueWrite();
    await timers.advance(AUTOSAVE_AFTER_ENTRY_MS);

    store.commitGesture('trim-clip');
    await timers.advance(0);

    expect(copy.writes).toEqual([{ text: serializeProject(presentOf(store)), file: savedEntry }]);
    expect(presentOf(store).name).toBe('Transient');
  });

  it('starts the due write when the gesture is cancelled, never of the transient revision', async () => {
    const { timers, store, copy, committed } = gestureOverDueWrite();
    await timers.advance(AUTOSAVE_AFTER_ENTRY_MS);

    store.cancelGesture();
    await timers.advance(0);

    expect(copy.writes).toEqual([{ text: serializeProject(committed), file: savedEntry }]);
  });

  it('starts the due write from a timer after the gesture ends, never inside the commit or the cancel', async () => {
    for (const end of ['commit', 'cancel'] as const) {
      const { timers, store, copy } = gestureOverDueWrite();
      await timers.advance(AUTOSAVE_AFTER_ENTRY_MS);

      if (end === 'commit') store.commitGesture('trim-clip');
      else store.cancelGesture();

      expect(copy.writes).toEqual([]);
      await timers.advance(0);
      expect(copy.writes).toHaveLength(1);
    }
  });

  it('starts nothing when the gesture ends before the write was due', async () => {
    const { store, timers, copy } = setup();
    openClean(store);
    edit(store, 'Edited');
    store.beginGesture();
    store.updateGesture(renaming('Transient'));
    await timers.advance(1_000);

    store.cancelGesture();
    await timers.advance(0);

    expect(copy.writes).toEqual([]);
  });

  it('answers a gesture at once while a write is in flight, and the write still finishes', async () => {
    const { timers, store, copy } = setup();
    openClean(store);
    edit(store, 'Edited');
    const release = copy.hold();
    await timers.advance(AUTOSAVE_AFTER_ENTRY_MS);
    expect(copy.concurrent()).toBe(1);

    const answers = [
      store.beginGesture(),
      store.updateGesture(renaming('Transient')),
      store.commitGesture('trim-clip'),
    ];
    expect(answers.map((answer) => answer.ok)).toEqual([true, true, true]);
    release();
    await settle();

    expect(copy.concurrent()).toBe(0);
    expect(copy.writes).toHaveLength(1);
  });
});

describe('one write at a time (AS6)', () => {
  it('coalesces the ticks that come during a write into one more write after it', async () => {
    const { timers, store, copy } = setup();
    openClean(store);
    edit(store, 'First');
    const release = copy.hold();
    await timers.advance(AUTOSAVE_AFTER_ENTRY_MS);

    edit(store, 'Second');
    await timers.advance(AUTOSAVE_AFTER_ENTRY_MS);
    edit(store, 'Third');
    await timers.advance(AUTOSAVE_AFTER_ENTRY_MS);
    expect(copy.writes).toHaveLength(1);
    release();
    await settle();

    expect(copy.writes).toHaveLength(2);
    expect(copy.writes[1]?.text).toBe(serializeProject(presentOf(store)));
    expect(copy.maxConcurrent()).toBe(1);
  });

  it('starts no second write when nothing came due during the first', async () => {
    const { timers, store, copy } = setup();
    openClean(store);
    edit(store, 'First');
    const release = copy.hold();
    await timers.advance(AUTOSAVE_AFTER_ENTRY_MS);

    release();
    await timers.advance(10 * AUTOSAVE_INTERVAL_MS);

    expect(copy.writes).toHaveLength(1);
  });

  it('never has two writes in flight over a long script of edits and ticks', async () => {
    const { timers, store, copy } = setup();
    openClean(store);
    const release = copy.hold();

    for (let step = 0; step < 6; step += 1) {
      edit(store, `Edit ${step}`);
      await timers.advance(AUTOSAVE_AFTER_ENTRY_MS);
    }
    release();
    await timers.advance(AUTOSAVE_INTERVAL_MS);

    expect(copy.maxConcurrent()).toBe(1);
  });
});

describe('waits are timer delays (AS9, AS10)', () => {
  it('never reads the clock: every wait goes through the timers', async () => {
    const { timers, store } = setup();
    openClean(store);

    edit(store, 'First');
    await timers.advance(AUTOSAVE_AFTER_ENTRY_MS);
    edit(store, 'Second');
    await timers.advance(AUTOSAVE_INTERVAL_MS);

    expect(timers.nowReads()).toBe(0);
  });

  it('fires the 5 000 ms wait at its delay when the clock jumps backwards and forwards', async () => {
    const { timers, store, copy } = setup();
    openClean(store);
    edit(store, 'Edited');

    timers.setNow(1_000);
    await timers.advance(AUTOSAVE_AFTER_ENTRY_MS - 1);
    expect(copy.writes).toEqual([]);
    timers.setNow(9_000_000_000_000);
    await timers.advance(1);

    expect(copy.writes).toHaveLength(1);
  });

  it('fires the 60 000 ms retry at its delay when the clock jumps', async () => {
    const { timers, store, copy } = setup();
    openClean(store);
    copy.failures.push(FAILURE);
    edit(store, 'Edited');
    await timers.advance(AUTOSAVE_AFTER_ENTRY_MS);

    timers.setNow(1);
    await timers.advance(AUTOSAVE_INTERVAL_MS - 1);
    expect(copy.writes).toHaveLength(1);
    timers.setNow(9_000_000_000_000);
    await timers.advance(1);

    expect(copy.writes).toHaveLength(2);
  });

  it('clears every timer on stop, and writes nothing after it', async () => {
    const { timers, store, copy, autosave } = setup();
    openClean(store);
    edit(store, 'Edited');
    expect(timers.pending()).toBeGreaterThan(0);

    await autosave.stop();
    await timers.advance(10 * AUTOSAVE_INTERVAL_MS);

    expect(timers.pending()).toBe(0);
    expect(copy.writes).toEqual([]);
  });

  it('ignores edits after stop, and stop is idempotent', async () => {
    const { timers, store, copy, autosave } = setup();
    openClean(store);
    await autosave.stop();

    edit(store, 'Edited');
    await autosave.stop();
    await timers.advance(2 * AUTOSAVE_INTERVAL_MS);

    expect(copy.writes).toEqual([]);
    expect(timers.pending()).toBe(0);
  });

  it('answers a stop once the write in flight has settled, and tells it so', async () => {
    const { timers, store, copy, autosave } = setup();
    openClean(store);
    edit(store, 'Edited');
    const release = copy.hold();
    await timers.advance(AUTOSAVE_AFTER_ENTRY_MS);

    let stopped = false;
    const stopping = autosave.stop().then(() => {
      stopped = true;
    });
    await settle();
    expect(stopped).toBe(false);
    release();
    await stopping;

    expect(stopped).toBe(true);
    expect(copy.cancelledAtEnd()).toBe(true);
  });
});

describe('a document that is clean again (RC9)', () => {
  it('asks for the copy to be deleted, once, when an undo makes the document clean after a write', async () => {
    const { timers, store, deletions } = setup();
    openClean(store);
    edit(store, 'Edited');
    await timers.advance(AUTOSAVE_AFTER_ENTRY_MS);

    store.undo();

    expect(deletions.count).toBe(1);
    expect(timers.pending()).toBe(0);
  });

  it('asks again for a redo that is followed by an undo, each time the document is clean', async () => {
    const { timers, store, deletions } = setup();
    openClean(store);
    edit(store, 'Edited');
    await timers.advance(AUTOSAVE_AFTER_ENTRY_MS);
    store.undo();

    store.redo();
    await timers.advance(AUTOSAVE_AFTER_ENTRY_MS);
    store.undo();

    expect(deletions.count).toBe(2);
  });

  it('asks for nothing when the document became clean before any write started', async () => {
    const { store, deletions } = setup();
    openClean(store);
    edit(store, 'Edited');

    store.undo();

    expect(deletions.count).toBe(0);
  });

  it('asks for nothing when a Save made the document clean: the controller deletes then', async () => {
    const { timers, store, deletions } = setup();
    openClean(store);
    edit(store, 'Edited');
    await timers.advance(AUTOSAVE_AFTER_ENTRY_MS);

    store.markSaved(savedEntry, presentOf(store));

    expect(deletions.count).toBe(0);
  });

  it('asks for nothing when a New or an Open replaced a dirty document', async () => {
    const { timers, store, deletions } = setup();
    openClean(store);
    edit(store, 'Edited');
    await timers.advance(AUTOSAVE_AFTER_ENTRY_MS);

    openClean(store, 'Other');

    expect(deletions.count).toBe(0);
  });

  it('writes the present revision again after the copy was removed, as it no longer holds it', async () => {
    const { timers, store, copy, autosave } = setup();
    openClean(store);
    edit(store, 'Edited');
    await timers.advance(AUTOSAVE_AFTER_ENTRY_MS);
    expect(copy.writes).toHaveLength(1);

    autosave.copyRemoved();
    await timers.advance(AUTOSAVE_INTERVAL_MS - 1);
    expect(copy.writes).toHaveLength(1);
    await timers.advance(1);

    expect(copy.writes).toHaveLength(2);
  });

  it('does not count a write that was in flight at the removal as the copy’s content', async () => {
    const { timers, store, copy, autosave } = setup();
    openClean(store);
    edit(store, 'Edited');
    const release = copy.hold();
    await timers.advance(AUTOSAVE_AFTER_ENTRY_MS);

    autosave.copyRemoved();
    release();
    await settle();
    await timers.advance(AUTOSAVE_INTERVAL_MS);

    expect(copy.writes).toHaveLength(2);
  });
});

describe('the constants of the schedule', () => {
  it('are 60 s and 5 s', () => {
    expect([AUTOSAVE_INTERVAL_MS, AUTOSAVE_AFTER_ENTRY_MS]).toEqual([60_000, 5_000]);
  });
});
