import { describe, expect, it } from 'vitest';

import {
  asAssetId,
  asClipId,
  beginGesture,
  canRedo,
  canUndo,
  createHistory,
  currentRevision,
  execute,
  redoName,
  undo,
  undoName,
} from '@moviemaker/core';
import type { CommandResult, History, Project, ReadOnlyReason } from '@moviemaker/core';

import {
  selectCanRedo,
  selectCanUndo,
  selectGestureActive,
  selectRedoName,
  selectRevision,
  selectUndoName,
} from './selectors';
import type { AppState } from './state';
import { createAppStateStore } from './store';

const S = 1_000_000;

const project: Project = {
  schemaVersion: 1,
  id: 'project-selectors',
  name: 'Selectors',
  canvas: { aspect: { w: 16, h: 9 }, background: 'black' },
  defaultFit: 'fit',
  assets: {
    [asAssetId('photo-1')]: {
      id: asAssetId('photo-1'),
      fingerprint: `fp1-1000-${'a'.repeat(64)}`,
      fileName: 'photo-1.jpg',
      locations: {},
      kind: 'photo',
      metadata: { mimeType: 'image/jpeg', width: 4000, height: 3000, orientation: 1 },
    },
  },
  sequence: [
    {
      kind: 'photo',
      id: asClipId('clip-1'),
      assetId: asAssetId('photo-1'),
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

const readOnlyReason: ReadOnlyReason = {
  code: 'newer-schema-version',
  fileVersion: 2,
  supportedVersion: 1,
};

function renaming(name: string) {
  return (current: Project): CommandResult => ({
    ok: true,
    project: { ...current, name },
    notices: [],
    created: [],
  });
}

function openStore() {
  const store = createAppStateStore<string>();
  store.setDocument({ project, file: undefined, clean: true });
  return store;
}

function answers(state: AppState<string>) {
  return {
    revision: selectRevision(state),
    canUndo: selectCanUndo(state),
    canRedo: selectCanRedo(state),
    undoName: selectUndoName(state),
    redoName: selectRedoName(state),
    gestureActive: selectGestureActive(state),
  };
}

function coreAnswers(history: History) {
  return {
    revision: currentRevision(history),
    canUndo: canUndo(history),
    canRedo: canRedo(history),
    undoName: undoName(history),
    redoName: redoName(history),
    gestureActive: history.gesture !== undefined,
  };
}

describe('selectors with no document', () => {
  it('answer no revision, nothing to undo or redo, and no gesture', () => {
    const state = createAppStateStore<string>().getState();

    expect(answers(state)).toEqual({
      revision: undefined,
      canUndo: false,
      canRedo: false,
      undoName: undefined,
      redoName: undefined,
      gestureActive: false,
    });
  });
});

describe('selectors over an editable document, against core’s own functions', () => {
  it('answer as core does for a fresh history', () => {
    const store = openStore();

    expect(answers(store.getState())).toEqual(coreAnswers(createHistory(project)));
  });

  it('answer as core does after an edit', () => {
    const store = openStore();
    let history = createHistory(project);

    store.execute('set-clip-duration', renaming('One'));
    history = execute(history, 'set-clip-duration', renaming('One')).history;

    expect(answers(store.getState()).canUndo).toBe(true);
    expect(answers(store.getState()).undoName).toBe('set-clip-duration');
    expect(answers(store.getState()).revision?.name).toBe(currentRevision(history).name);
    expect(answers(store.getState()).canRedo).toBe(canRedo(history));
  });

  it('answer as core does after an undo: the redo is the edit', () => {
    const store = openStore();
    store.execute('trim-clip', renaming('One'));
    store.execute('set-clip-duration', renaming('Two'));

    store.undo();

    expect(answers(store.getState())).toMatchObject({
      canUndo: true,
      canRedo: true,
      undoName: 'trim-clip',
      redoName: 'set-clip-duration',
    });
    const history = store.getState().document?.history;
    expect(history && undoName(history)).toBe('trim-clip');
    expect(history && redoName(history)).toBe('set-clip-duration');
  });

  it('answer as core does for the whole script of edits and undos', () => {
    const store = openStore();
    let history = createHistory(project);
    const steps = ['One', 'Two', 'Three'].map((name) => renaming(name));
    const cache = new Map<number, CommandResult>();
    const memo = (index: number) => (current: Project) => {
      const cached = cache.get(index) ?? steps[index]?.(current);
      if (cached === undefined) throw new Error('no such step');
      cache.set(index, cached);
      return cached;
    };

    const checks: unknown[][] = [];
    const compare = () => {
      const document = store.getState().document?.history;
      checks.push([answers(store.getState()), document ? coreAnswers(document) : undefined]);
      expect(history.present).toBe(document?.present);
    };
    for (let index = 0; index < 3; index++) {
      store.execute('trim-clip', memo(index));
      history = execute(history, 'trim-clip', memo(index)).history;
      compare();
    }
    store.undo();
    history = undo(history);
    compare();

    expect(
      checks.filter(([actual, expected]) => JSON.stringify(actual) !== JSON.stringify(expected)),
    ).toEqual([]);
  });

  it('answer the transient revision and an active gesture during a gesture', () => {
    const store = openStore();
    store.execute('trim-clip', renaming('One'));
    store.beginGesture();
    store.updateGesture(renaming('Transient'));

    const state = store.getState();

    expect(selectRevision(state)?.name).toBe('Transient');
    expect(selectGestureActive(state)).toBe(true);
    expect(selectUndoName(state)).toBe('trim-clip');
  });

  it('answer as core does for a history with a gesture begun', () => {
    const history = beginGesture(createHistory(project));

    expect(coreAnswers(history).gestureActive).toBe(true);
    expect(coreAnswers(history).revision).toBe(project);
  });

  it('end the gesture’s answer on commit and on cancel', () => {
    const store = openStore();
    const flags: boolean[] = [];

    store.beginGesture();
    flags.push(selectGestureActive(store.getState()));
    store.cancelGesture();
    flags.push(selectGestureActive(store.getState()));
    store.beginGesture();
    store.commitGesture('trim-clip');
    flags.push(selectGestureActive(store.getState()));

    expect(flags).toEqual([true, false, false]);
  });

  it('are pure: the same state gives the same answers and the state is untouched', () => {
    const store = openStore();
    store.execute('trim-clip', renaming('One'));
    const state = store.getState();

    const first = answers(state);
    const second = answers(state);

    expect(second).toStrictEqual(first);
    expect(store.getState()).toBe(state);
  });
});

describe('selectors over a read-only document (RO6)', () => {
  it('answer the project to play, and no undo, redo, or gesture', () => {
    const readOnlyProject = { ...project, schemaVersion: 2 };
    const store = createAppStateStore<string>();
    store.setDocument({
      project: readOnlyProject,
      readOnly: readOnlyReason,
      file: undefined,
      clean: true,
    });

    expect(answers(store.getState())).toEqual({
      revision: readOnlyProject,
      canUndo: false,
      canRedo: false,
      undoName: undefined,
      redoName: undefined,
      gestureActive: false,
    });
    expect(selectRevision(store.getState())).toBe(readOnlyProject);
  });
});

describe('selectors over a hand-made state', () => {
  it('read only the document’s history, revision, and gesture', () => {
    const history = createHistory(project);
    const state: AppState<string> = {
      document: {
        opened: 1,
        history,
        readOnly: undefined,
        revision: project,
        file: undefined,
        cleanRevision: project,
        dirty: false,
      },
      selection: [],
      notices: [],
      diagnostics: [],
      capabilities: 'profile',
    };

    expect(answers(state)).toEqual(coreAnswers(history));
  });
});
