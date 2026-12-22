import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  addClips,
  asAssetId,
  asClipId,
  beginGesture,
  cancelGesture,
  commitGesture,
  createHistory,
  currentRevision,
  execute,
  moveMusicClip,
  redo,
  removeClips,
  reorderClips,
  setClipDuration,
  setPanZoom,
  setTransition,
  trimClip,
  undo,
  updateGesture,
  validateProject,
} from '@moviemaker/core';
import type {
  AudioAsset,
  ClipId,
  CommandName,
  CommandResult,
  History,
  Notice,
  PhotoAsset,
  Project,
  ReadOnlyReason,
  VideoAsset,
} from '@moviemaker/core';
import type { ProjectEntry } from '@moviemaker/platform';

import { DIAGNOSTIC_LIMIT, NOTICE_LIMIT } from './state';
import type { AppState, AppStateStore, Diagnostic } from './state';
import { createAppStateStore } from './store';
import type { InternalAppStateStore } from './store';

const S = 1_000_000;

interface Profile {
  readonly tag: string;
}

type Store = InternalAppStateStore<Profile>;
type Command = (project: Project) => CommandResult;

const readOnlyReason: ReadOnlyReason = {
  code: 'newer-schema-version',
  fileVersion: 2,
  supportedVersion: 1,
};

function entryOf(name: string): ProjectEntry {
  return { location: `projects/${name}.mmproj`, name: `${name}.mmproj`, modified: 1_000 };
}

function fingerprint(letter: string): string {
  return `fp1-1000-${letter.repeat(64)}`;
}

function photoAsset(id: string, letter: string): PhotoAsset {
  return {
    id: asAssetId(id),
    fingerprint: fingerprint(letter),
    fileName: `${id}.jpg`,
    locations: { windows: `C:\\media\\${id}.jpg` },
    kind: 'photo',
    metadata: { mimeType: 'image/jpeg', width: 4000, height: 3000, orientation: 1 },
  };
}

const videoAsset: VideoAsset = {
  id: asAssetId('video-1'),
  fingerprint: fingerprint('c'),
  fileName: 'waves.mp4',
  locations: { windows: 'C:\\media\\waves.mp4' },
  kind: 'video',
  metadata: {
    mimeType: 'video/mp4',
    duration: 12 * S,
    width: 1920,
    height: 1080,
    rotation: 0,
    videoCodec: 'avc1.64001f',
  },
};

const songAsset: AudioAsset = {
  id: asAssetId('song-1'),
  fingerprint: fingerprint('d'),
  fileName: 'song.mp3',
  locations: { windows: 'C:\\media\\song.mp3' },
  kind: 'audio',
  metadata: {
    mimeType: 'audio/mpeg',
    duration: 30 * S,
    codec: 'mp3',
    sampleRate: 44100,
    channels: 2,
  },
};

const crossfade = (duration: number) => ({ id: 'transition.crossfade@1', duration });

function startProject(): Project {
  return {
    schemaVersion: 1,
    id: 'project-store-tests',
    name: 'Store tests',
    canvas: { aspect: { w: 16, h: 9 }, background: 'black' },
    defaultFit: 'fit',
    assets: {
      [asAssetId('photo-1')]: photoAsset('photo-1', 'a'),
      [asAssetId('photo-2')]: photoAsset('photo-2', 'b'),
      [asAssetId('video-1')]: videoAsset,
      [asAssetId('song-1')]: songAsset,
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
      {
        kind: 'video',
        id: asClipId('clip-2'),
        assetId: asAssetId('video-1'),
        in: 1 * S,
        out: 9 * S,
        speed: 1,
        pitch: 'preserve',
        audioEnabled: true,
        volume: 1,
        audioFadeIn: 'none',
        audioFadeOut: 'none',
        rotation: 0,
        effects: [],
        transitionIn: crossfade(1 * S),
      },
      {
        kind: 'photo',
        id: asClipId('clip-3'),
        assetId: asAssetId('photo-2'),
        duration: 3 * S,
        rotation: 0,
        effects: [],
        transitionIn: crossfade(S / 2),
      },
      {
        kind: 'photo',
        id: asClipId('clip-4'),
        assetId: asAssetId('photo-1'),
        duration: 5 * S,
        rotation: 0,
        effects: [],
      },
    ],
    captions: [],
    music: [
      {
        id: 'music-1',
        volume: 1,
        clips: [
          {
            id: asClipId('music-clip-1'),
            assetId: asAssetId('song-1'),
            in: 0,
            out: 20 * S,
            start: 0,
            fadeIn: 0,
            fadeOut: 2 * S,
            volume: 1,
          },
        ],
      },
    ],
    narration: {
      volume: 1,
      clips: [
        {
          id: asClipId('narration-1'),
          assetId: asAssetId('song-1'),
          in: 0,
          out: 2 * S,
          fadeIn: 0,
          fadeOut: 0,
          volume: 1,
          anchorClipId: asClipId('clip-1'),
          offset: 0,
        },
      ],
    },
    ducking: { enabled: true, amount: 0.25 },
  };
}

function openStore(project: Project = startProject()): Store {
  const store = createAppStateStore<Profile>();
  store.setDocument({ project, file: undefined, clean: true });
  return store;
}

function openReadOnlyStore(): Store {
  const store = createAppStateStore<Profile>();
  store.setDocument({
    project: { ...startProject(), schemaVersion: 2 },
    readOnly: readOnlyReason,
    file: undefined,
    clean: true,
  });
  return store;
}

function renaming(name: string, notices: readonly Notice[] = []): Command {
  return (project) => ({ ok: true, project: { ...project, name }, notices, created: [] });
}

function counting(command: Command): { command: Command; calls: Project[] } {
  const calls: Project[] = [];
  return {
    calls,
    command: (project) => {
      calls.push(project);
      return command(project);
    },
  };
}

function noticeOf(n: number): Notice {
  return {
    code: 'transition-shortened',
    severity: 'info',
    clipId: asClipId('clip-2'),
    from: 1 * S,
    to: n,
  };
}

function trim(inPoint: number, out: number): Command {
  return (project) => trimClip(project, { clipId: asClipId('clip-2'), in: inPoint, out });
}

function historyOf(store: AppStateStore<Profile>): History {
  const history = store.getState().document?.history;
  if (history === undefined) throw new Error('the store holds no history');
  return history;
}

function revisionOf(store: AppStateStore<Profile>): Project {
  const document = store.getState().document;
  if (document === undefined) throw new Error('the store holds no document');
  return document.revision;
}

function record(
  store: AppStateStore<Profile>,
): { state: AppState<Profile>; previous: AppState<Profile> }[] {
  const calls: { state: AppState<Profile>; previous: AppState<Profile> }[] = [];
  store.subscribe((state, previous) => {
    calls.push({ state, previous });
  });
  return calls;
}

function clipIds(...ids: string[]): ClipId[] {
  return ids.map(asClipId);
}

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('the start project of these tests', () => {
  it('is a valid project', () => {
    expect(validateProject(startProject())).toEqual([]);
  });
});

describe('the initial state', () => {
  it('holds no document, selection, notice, diagnostic, or capability profile', () => {
    const store = createAppStateStore<Profile>();

    expect(store.getState()).toEqual({
      document: undefined,
      selection: [],
      notices: [],
      diagnostics: [],
      capabilities: undefined,
    });
  });

  it('has exactly the document slices of B1 and no playhead or playing state (ST10)', () => {
    const store = openStore();

    expect(Object.keys(store.getState()).sort()).toEqual([
      'capabilities',
      'diagnostics',
      'document',
      'notices',
      'selection',
    ]);
  });

  it('sets the capability profile in one change', () => {
    const store = createAppStateStore<Profile>();
    const calls = record(store);
    const profile: Profile = { tag: 'chrome' };

    store.setCapabilities(profile);

    expect(store.getState().capabilities).toBe(profile);
    expect(calls).toHaveLength(1);
  });
});

describe('opening a document', () => {
  it('opens an editable project clean, with core’s history over it', () => {
    const project = startProject();
    const store = openStore(project);

    const document = store.getState().document;

    expect(document).toMatchObject({ readOnly: undefined, file: undefined, dirty: false });
    expect(document?.revision).toBe(project);
    expect(document?.cleanRevision).toBe(project);
    expect(document?.history).toStrictEqual(createHistory(project));
  });

  it('opens a restored project dirty, with no clean revision (DC7)', () => {
    const project = startProject();
    const store = createAppStateStore<Profile>();

    store.setDocument({ project, file: undefined, clean: false });

    expect(store.getState().document).toMatchObject({ cleanRevision: undefined, dirty: true });
  });

  it('keeps the file of the document', () => {
    const store = createAppStateStore<Profile>();
    const file = entryOf('trip');

    store.setDocument({ project: startProject(), file, clean: true });

    expect(store.getState().document?.file).toBe(file);
  });

  it('opens a read-only project with no history, its reason, and not dirty (RO1)', () => {
    const store = openReadOnlyStore();

    const document = store.getState().document;

    expect(document?.history).toBeUndefined();
    expect(document?.readOnly).toBe(readOnlyReason);
    expect(document?.dirty).toBe(false);
    expect(document?.revision.schemaVersion).toBe(2);
  });

  it('clears the selection when a document is opened', () => {
    const store = openStore();
    store.select(clipIds('clip-1'));

    store.setDocument({ project: startProject(), file: undefined, clean: true });

    expect(store.getState().selection).toEqual([]);
  });

  it('removes the document and notifies, unless there is none', () => {
    const store = openStore();
    const calls = record(store);

    store.setDocument(undefined);
    store.setDocument(undefined);

    expect(store.getState().document).toBeUndefined();
    expect(calls).toHaveLength(1);
  });

  it('makes the saved revision clean and keeps the history', () => {
    const store = openStore();
    store.execute('trim-clip', trim(2 * S, 8 * S));
    const history = historyOf(store);
    const file = entryOf('trip');

    store.markSaved(file, history.present);

    expect(store.getState().document).toMatchObject({
      file,
      cleanRevision: history.present,
      dirty: false,
    });
    expect(historyOf(store)).toBe(history);
  });

  it('stays dirty when the revision saved is no longer the present one', () => {
    const store = openStore();
    store.execute('trim-clip', trim(2 * S, 8 * S));
    const saved = historyOf(store).present;
    store.execute('trim-clip', trim(3 * S, 8 * S));

    store.markSaved(entryOf('a'), saved);

    expect(store.getState().document?.dirty).toBe(true);
  });

  it('ignores a save of a read-only document', () => {
    const store = openReadOnlyStore();
    const calls = record(store);

    store.markSaved(entryOf('a'), revisionOf(store));

    expect(calls).toHaveLength(0);
  });
});

describe('execute (ST1, ST2)', () => {
  it('records an applied command as core’s execute does, and answers its result', () => {
    const store = openStore();
    const expected = execute(createHistory(startProject()), 'trim-clip', trim(2 * S, 8 * S));

    const answer = store.execute('trim-clip', trim(2 * S, 8 * S));

    expect(answer.ok && answer.result.ok).toBe(true);
    expect(historyOf(store).past.map((step) => step.name)).toEqual(['trim-clip']);
    expect(historyOf(store)).toStrictEqual(expected.history);
  });

  it('calls the command once, on the present revision', () => {
    const project = startProject();
    const store = openStore(project);
    const command = counting(renaming('One'));

    store.execute('trim-clip', command.command);

    expect(command.calls).toHaveLength(1);
    expect(command.calls[0]).toBe(project);
  });

  it('keeps core’s revisions as returned, by identity (ST11)', () => {
    const store = openStore();
    let produced: Project | undefined;

    store.execute('trim-clip', (project) => {
      const result = renaming('Identity')(project);
      produced = result.ok ? result.project : undefined;
      return result;
    });

    expect(revisionOf(store)).toBe(produced);
    expect(historyOf(store).present).toBe(produced);
  });

  it('keeps the state object when core rejects the command (ST3)', () => {
    const store = openStore();
    const before = store.getState();
    const calls = record(store);

    const answer = store.execute('trim-clip', trim(2 * S, 13 * S));

    expect(answer.ok && answer.result).toMatchObject({
      ok: false,
      rejection: { code: 'beyond-source' },
    });
    expect(store.getState()).toBe(before);
    expect(calls).toHaveLength(0);
  });

  it('keeps the state object when the command changes nothing (ST3)', () => {
    const store = openStore();
    const before = store.getState();
    const calls = record(store);

    const answer = store.execute('trim-clip', (project) => ({
      ok: true,
      project,
      notices: [],
      created: [],
    }));

    expect(answer.ok).toBe(true);
    expect(store.getState()).toBe(before);
    expect(calls).toHaveLength(0);
  });

  it('throws a command’s own model error and leaves the state as it was (ST5)', () => {
    const store = openStore();
    const before = store.getState();

    const run = () =>
      store.execute('trim-clip', (project) =>
        trimClip(project, { clipId: asClipId('no-such-clip'), in: 0, out: S }),
      );

    expect(run).toThrow(expect.objectContaining({ name: 'ProjectModelError', code: 'unknown-id' }));
    expect(store.getState()).toBe(before);
  });

  it('makes the document dirty by identity: clean after an undo, dirty again after a redo (DC7)', () => {
    const store = openStore();

    store.execute('trim-clip', trim(2 * S, 8 * S));
    const afterEdit = store.getState().document?.dirty;
    store.undo();
    const afterUndo = store.getState().document?.dirty;
    store.redo();
    const afterRedo = store.getState().document?.dirty;

    expect([afterEdit, afterUndo, afterRedo]).toEqual([true, false, true]);
  });

  it('is dirty after a command that returns an equal copy, the revision differing by identity (DC7)', () => {
    const store = openStore();

    store.execute('trim-clip', (project) => ({
      ok: true,
      project: { ...project },
      notices: [],
      created: [],
    }));

    expect(store.getState().document?.dirty).toBe(true);
  });

  it('adds one notice per notice of the result, named by the command (ST8)', () => {
    const store = openStore();

    store.execute('set-clip-duration', renaming('Notices', [noticeOf(1), noticeOf(2)]));

    expect(store.getState().notices).toEqual([
      { id: 1, command: 'set-clip-duration', notice: noticeOf(1) },
      { id: 2, command: 'set-clip-duration', notice: noticeOf(2) },
    ]);
  });

  it('adds the notices of a real command, as core reports them', () => {
    const store = openStore();

    const answer = store.execute('set-clip-duration', (project) =>
      setClipDuration(project, { clipId: asClipId('clip-1'), duration: 1 * S }),
    );

    expect(answer.ok && answer.result.ok && answer.result.notices.length).toBeGreaterThan(0);
    expect(store.getState().notices.map((entry) => entry.notice.code)).toEqual(
      answer.ok && answer.result.ok ? answer.result.notices.map((notice) => notice.code) : [],
    );
  });

  it('adds no notice for a rejected command', () => {
    const store = openStore();

    store.execute('trim-clip', trim(2 * S, 13 * S));

    expect(store.getState().notices).toEqual([]);
  });
});

describe('undo and redo (ST1, ST3)', () => {
  it('match core’s history over the same steps', () => {
    const start = startProject();
    const store = openStore(start);
    let history = createHistory(start);
    const shared = [trim(2 * S, 8 * S), trim(3 * S, 7 * S), renaming('Third')].map(memoized);

    for (const command of shared) {
      store.execute('trim-clip', command);
      history = execute(history, 'trim-clip', command).history;
    }
    store.undo();
    history = undo(history);
    store.undo();
    history = undo(history);
    store.redo();
    history = redo(history);

    expect(historyOf(store)).toStrictEqual(history);
    expect(revisionOf(store)).toBe(history.present);
  });

  it('answers ok and keeps the state object when there is nothing to undo or redo (ST3)', () => {
    const store = openStore();
    const before = store.getState();
    const calls = record(store);

    const answers = [store.undo(), store.redo()];

    expect(answers).toEqual([{ ok: true }, { ok: true }]);
    expect(store.getState()).toBe(before);
    expect(calls).toHaveLength(0);
  });

  it('returns to the earlier revision by identity', () => {
    const project = startProject();
    const store = openStore(project);
    store.execute('trim-clip', trim(2 * S, 8 * S));

    store.undo();

    expect(revisionOf(store)).toBe(project);
  });
});

describe('gestures (ST4)', () => {
  it('shows the transient revision without touching the history', () => {
    const project = startProject();
    const store = openStore(project);
    store.beginGesture();

    store.updateGesture(trim(2 * S, 8 * S));

    const history = historyOf(store);
    expect(revisionOf(store)).not.toBe(project);
    expect(history.present).toBe(project);
    expect(history.past).toEqual([]);
    expect(history.future).toEqual([]);
    expect(store.getState().document?.dirty).toBe(false);
  });

  it('is active from begin until commit or cancel', () => {
    const store = openStore();
    const states: boolean[] = [];
    const log = () => states.push(historyOf(store).gesture !== undefined);

    log();
    store.beginGesture();
    log();
    store.cancelGesture();
    log();
    store.beginGesture();
    store.commitGesture('trim-clip');
    log();

    expect(states).toEqual([false, true, false, false]);
  });

  it('runs every update on the gesture’s base, not on the previous transient revision', () => {
    const project = startProject();
    const store = openStore(project);
    const first = counting(trim(2 * S, 8 * S));
    const second = counting(trim(3 * S, 8 * S));
    store.beginGesture();

    store.updateGesture(first.command);
    store.updateGesture(second.command);

    expect([first.calls[0], second.calls[0]]).toEqual([project, project]);
  });

  it('records one history entry from the base to the last transient revision on commit', () => {
    const project = startProject();
    const store = openStore(project);
    store.beginGesture();
    store.updateGesture(trim(2 * S, 8 * S));
    store.updateGesture(trim(3 * S, 7 * S));
    const transient = revisionOf(store);

    store.commitGesture('trim-clip');

    const history = historyOf(store);
    expect(history.present).toBe(transient);
    expect(history.past.map((step) => step.name)).toEqual(['trim-clip']);
    expect(history.gesture).toBeUndefined();
    expect(store.getState().document?.dirty).toBe(true);
  });

  it('undoes a committed gesture in one step, back to the base by identity', () => {
    const project = startProject();
    const store = openStore(project);
    store.beginGesture();
    store.updateGesture(trim(2 * S, 8 * S));
    store.updateGesture(trim(3 * S, 7 * S));
    store.commitGesture('trim-clip');

    store.undo();

    expect(revisionOf(store)).toBe(project);
    expect(historyOf(store).past).toEqual([]);
  });

  it('records no entry when the last transient revision is the base', () => {
    const project = startProject();
    const store = openStore(project);
    store.beginGesture();
    store.updateGesture(trim(2 * S, 8 * S));
    store.updateGesture((base) => ({ ok: true, project: base, notices: [], created: [] }));

    store.commitGesture('trim-clip');

    expect(historyOf(store).past).toEqual([]);
    expect(revisionOf(store)).toBe(project);
  });

  it('restores the present revision on cancel', () => {
    const project = startProject();
    const store = openStore(project);
    store.beginGesture();
    store.updateGesture(trim(2 * S, 8 * S));

    store.cancelGesture();

    expect(revisionOf(store)).toBe(project);
    expect(historyOf(store)).toStrictEqual(createHistory(project));
  });

  it('cancels the gesture on undo and undoes nothing else', () => {
    const project = startProject();
    const store = openStore(project);
    store.execute('trim-clip', trim(2 * S, 8 * S));
    const committed = historyOf(store).present;
    store.beginGesture();
    store.updateGesture(trim(3 * S, 7 * S));

    store.undo();

    expect(revisionOf(store)).toBe(committed);
    expect(historyOf(store).past.map((step) => step.name)).toEqual(['trim-clip']);
    expect(historyOf(store).gesture).toBeUndefined();
  });

  it('changes nothing on redo during a gesture', () => {
    const store = openStore();
    store.execute('trim-clip', trim(2 * S, 8 * S));
    store.undo();
    store.beginGesture();
    const before = store.getState();

    const answer = store.redo();

    expect(answer).toEqual({ ok: true });
    expect(store.getState()).toBe(before);
  });

  it('refuses execute and a second begin during a gesture, unchanged (ST5)', () => {
    const store = openStore();
    store.beginGesture();
    const before = store.getState();
    const command = counting(renaming('No'));

    const answers = [store.execute('trim-clip', command.command), store.beginGesture()];

    expect(answers).toEqual([
      { ok: false, refused: 'gesture-active' },
      { ok: false, refused: 'gesture-active' },
    ]);
    expect(command.calls).toEqual([]);
    expect(store.getState()).toBe(before);
  });

  it.each([
    ['updateGesture', (store: Store) => store.updateGesture(renaming('No'))],
    ['commitGesture', (store: Store) => store.commitGesture('trim-clip')],
    ['cancelGesture', (store: Store) => store.cancelGesture()],
  ])('refuses %s with no gesture in progress (ST5)', (_label, act) => {
    const store = openStore();
    const before = store.getState();

    expect(act(store)).toEqual({ ok: false, refused: 'no-gesture' });
    expect(store.getState()).toBe(before);
  });

  it('keeps the previous transient revision and the state when an update is rejected', () => {
    const store = openStore();
    store.beginGesture();
    store.updateGesture(trim(2 * S, 8 * S));
    const before = store.getState();

    const answer = store.updateGesture(trim(2 * S, 13 * S));

    expect(answer.ok && answer.result.ok).toBe(false);
    expect(store.getState()).toBe(before);
  });

  it('keeps the state when an update returns the transient revision it already has', () => {
    const store = openStore();
    store.beginGesture();
    store.updateGesture(trim(2 * S, 8 * S));
    const before = store.getState();
    const transient = revisionOf(store);

    store.updateGesture(() => ({ ok: true, project: transient, notices: [], created: [] }));

    expect(store.getState()).toBe(before);
  });

  it('adds the notices of the last applied update at commit, not before', () => {
    const store = openStore();
    store.beginGesture();
    store.updateGesture(renaming('One', [noticeOf(1)]));
    store.updateGesture(renaming('Two', [noticeOf(2), noticeOf(3)]));
    const during = store.getState().notices;

    store.commitGesture('set-pan-zoom');

    expect(during).toEqual([]);
    expect(store.getState().notices).toEqual([
      { id: 1, command: 'set-pan-zoom', notice: noticeOf(2) },
      { id: 2, command: 'set-pan-zoom', notice: noticeOf(3) },
    ]);
  });

  it('adds no notice when the gesture is cancelled', () => {
    const store = openStore();
    store.beginGesture();
    store.updateGesture(renaming('One', [noticeOf(1)]));

    store.cancelGesture();

    expect(store.getState().notices).toEqual([]);
  });

  it('adds no notice when the commit records no entry', () => {
    const store = openStore();
    store.beginGesture();
    store.updateGesture(renaming('One', [noticeOf(1)]));
    store.updateGesture((base) => ({ ok: true, project: base, notices: [], created: [] }));

    store.commitGesture('set-pan-zoom');

    expect(store.getState().notices).toEqual([]);
  });

  it('forgets the notices of a gesture that an undo cancelled', () => {
    const store = openStore();
    store.beginGesture();
    store.updateGesture(renaming('One', [noticeOf(1)]));
    store.undo();
    store.beginGesture();
    store.updateGesture(renaming('Two'));

    store.commitGesture('set-pan-zoom');

    expect(store.getState().notices).toEqual([]);
  });

  it('makes the commit as core’s history does', () => {
    const store = openStore();
    let history = createHistory(startProject());
    const shared = memoized(trim(2 * S, 8 * S));

    store.beginGesture();
    store.updateGesture(shared);
    store.commitGesture('trim-clip');
    history = commitGesture(updateGesture(beginGesture(history), shared).history, 'trim-clip');

    expect(historyOf(store)).toStrictEqual(history);
    expect(cancelGesture(beginGesture(history))).toStrictEqual(history);
  });
});

describe('answers without a document (ST5)', () => {
  const actions: readonly [string, (store: Store, command: Command) => unknown][] = [
    ['execute', (store, command) => store.execute('trim-clip', command)],
    ['undo', (store) => store.undo()],
    ['redo', (store) => store.redo()],
    ['beginGesture', (store) => store.beginGesture()],
    ['updateGesture', (store, command) => store.updateGesture(command)],
    ['commitGesture', (store) => store.commitGesture('trim-clip')],
    ['cancelGesture', (store) => store.cancelGesture()],
  ];

  it.each(actions)(
    'refuses %s with no-document, calls nothing, and changes nothing',
    (_label, act) => {
      const store = createAppStateStore<Profile>();
      const before = store.getState();
      const calls = record(store);
      const command = counting(renaming('No'));

      expect(act(store, command.command)).toEqual({ ok: false, refused: 'no-document' });
      expect(command.calls).toEqual([]);
      expect(store.getState()).toBe(before);
      expect(calls).toHaveLength(0);
    },
  );
});

describe('subscribers (ST6)', () => {
  it('are called once per change, after it, with the new and the previous state', () => {
    const store = openStore();
    const before = store.getState();
    const seen: AppState<Profile>[] = [];
    const calls: { state: AppState<Profile>; previous: AppState<Profile> }[] = [];
    store.subscribe((state, previous) => {
      seen.push(store.getState());
      calls.push({ state, previous });
    });

    store.execute('trim-clip', trim(2 * S, 8 * S));

    expect(calls).toHaveLength(1);
    expect(calls[0]?.previous).toBe(before);
    expect(calls[0]?.state).toBe(store.getState());
    expect(seen[0]).toBe(store.getState());
  });

  it('are called for each of begin, an applied update, and commit, and not for a rejected update', () => {
    const store = openStore();
    const calls = record(store);

    store.beginGesture();
    store.updateGesture(trim(2 * S, 8 * S));
    store.updateGesture(trim(2 * S, 13 * S));
    store.updateGesture(trim(3 * S, 8 * S));
    store.commitGesture('trim-clip');

    expect(calls).toHaveLength(4);
  });

  it('are not called for an unchanged state: a rejected command, a no-op undo, a refusal', () => {
    const store = openStore();
    const calls = record(store);

    store.execute('trim-clip', trim(2 * S, 13 * S));
    store.undo();
    store.redo();
    store.commitGesture('trim-clip');
    store.dismissNotice(99);
    store.dismissDiagnostic('unknown');

    expect(calls).toHaveLength(0);
  });

  it('stop being called after the unsubscribe, which can be called twice', () => {
    const store = openStore();
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);

    store.execute('trim-clip', renaming('One'));
    unsubscribe();
    unsubscribe();
    store.execute('trim-clip', renaming('Two'));

    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('are called once per registration when the same function subscribes twice', () => {
    const store = openStore();
    const listener = vi.fn();
    const first = store.subscribe(listener);
    store.subscribe(listener);

    store.execute('trim-clip', renaming('One'));
    first();
    store.execute('trim-clip', renaming('Two'));

    expect(listener).toHaveBeenCalledTimes(3);
  });

  it('skip a listener that an earlier listener removed during the same change', () => {
    const store = openStore();
    const second = vi.fn();
    let removeSecond: () => void = () => undefined;
    store.subscribe(() => {
      removeSecond();
    });
    removeSecond = store.subscribe(second);

    store.execute('trim-clip', renaming('One'));

    expect(second).not.toHaveBeenCalled();
  });

  describe('that throw', () => {
    afterEach(() => {
      vi.useRealTimers();
    });

    it('do not stop the other listeners, and their error is rethrown asynchronously', () => {
      vi.useFakeTimers();
      const store = openStore();
      const failure = new Error('listener failed');
      const after = vi.fn();
      store.subscribe(() => {
        throw failure;
      });
      store.subscribe(after);

      const answer = store.execute('trim-clip', renaming('One'));

      expect(answer.ok).toBe(true);
      expect(after).toHaveBeenCalledTimes(1);
      expect(() => vi.runAllTimers()).toThrow(failure);
    });
  });

  it('see changes made by a listener in order, each change delivered to every listener', () => {
    const store = openStore();
    const log: string[] = [];
    let once = true;
    store.subscribe((state) => {
      log.push(`first:${state.document?.revision.name}`);
      if (once) {
        once = false;
        store.execute('trim-clip', renaming('Nested'));
      }
    });
    store.subscribe((state) => {
      log.push(`second:${state.document?.revision.name}`);
    });

    store.execute('trim-clip', renaming('Outer'));

    expect(log).toEqual(['first:Outer', 'second:Outer', 'first:Nested', 'second:Nested']);
  });

  it('are not called during the action that caused the change', () => {
    const store = openStore();
    const order: string[] = [];
    store.subscribe(() => {
      order.push('listener');
    });

    store.execute('trim-clip', (project) => {
      order.push('command');
      return renaming('One')(project);
    });
    order.push('returned');

    expect(order).toEqual(['command', 'listener', 'returned']);
  });
});

describe('selection (ST7)', () => {
  it('keeps distinct IDs of the revision, in the order given, and drops the others', () => {
    const store = openStore();

    store.select(clipIds('clip-3', 'no-such-clip', 'clip-1', 'clip-3'));

    expect(store.getState().selection).toEqual(['clip-3', 'clip-1']);
  });

  it('accepts the IDs of music and narration clips', () => {
    const store = openStore();

    store.select(clipIds('music-clip-1', 'narration-1'));

    expect(store.getState().selection).toEqual(['music-clip-1', 'narration-1']);
  });

  it('stays empty with no document, and does not notify', () => {
    const store = createAppStateStore<Profile>();
    const calls = record(store);

    store.select(clipIds('clip-1'));

    expect(store.getState().selection).toEqual([]);
    expect(calls).toHaveLength(0);
  });

  it('does not notify when the selection is the same', () => {
    const store = openStore();
    store.select(clipIds('clip-1', 'clip-2'));
    const calls = record(store);

    store.select(clipIds('clip-1', 'clip-2'));

    expect(calls).toHaveLength(0);
  });

  it('is not an edit: it adds no history entry and works on a read-only document', () => {
    const store = openStore();
    const history = historyOf(store);
    store.select(clipIds('clip-1'));
    const readOnly = openReadOnlyStore();

    readOnly.select(clipIds('clip-2'));

    expect(historyOf(store)).toBe(history);
    expect(readOnly.getState().selection).toEqual(['clip-2']);
    expect(readOnly.getState().document?.readOnly).toBe(readOnlyReason);
  });

  it('drops the IDs an applied command removed', () => {
    const store = openStore();
    store.select(clipIds('clip-2', 'clip-3'));

    store.execute('remove-clips', (project) =>
      removeClips(project, { clipIds: clipIds('clip-3') }),
    );

    expect(store.getState().selection).toEqual(['clip-2']);
  });

  it('drops the IDs an undo removed', () => {
    const store = openStore();
    store.execute('add-clips', (project) =>
      addClips(
        project,
        { at: 0, clips: [{ kind: 'photo', assetId: asAssetId('photo-1') }] },
        { newId: () => 'added-1' },
      ),
    );
    store.select(clipIds('added-1', 'clip-1'));

    store.undo();

    expect(store.getState().selection).toEqual(['clip-1']);
  });

  it('drops the IDs a transient revision lacks', () => {
    const store = openStore();
    store.select(clipIds('clip-3', 'clip-4'));
    store.beginGesture();

    store.updateGesture((project) => removeClips(project, { clipIds: clipIds('clip-3') }));

    expect(store.getState().selection).toEqual(['clip-4']);
  });

  it('keeps the same selection array when no ID is dropped', () => {
    const store = openStore();
    store.select(clipIds('clip-1'));
    const selection = store.getState().selection;

    store.execute('trim-clip', trim(2 * S, 8 * S));

    expect(store.getState().selection).toBe(selection);
  });
});

describe('notices (ST8)', () => {
  it('keeps the newest NOTICE_LIMIT, dropping the oldest', () => {
    const store = openStore();

    for (let n = 1; n <= 25; n++) store.execute('trim-clip', renaming(`Edit ${n}`, [noticeOf(n)]));

    const notices = store.getState().notices;
    expect(NOTICE_LIMIT).toBe(20);
    expect(notices.map((entry) => entry.id)).toEqual(
      Array.from({ length: 20 }, (_unused, index) => index + 6),
    );
  });

  it('keeps the newest NOTICE_LIMIT of one command’s notices', () => {
    const store = openStore();
    const many = Array.from({ length: 30 }, (_unused, index) => noticeOf(index + 1));

    store.execute('trim-clip', renaming('Many', many));

    const notices = store.getState().notices;
    expect(notices).toHaveLength(20);
    expect(notices[0]?.id).toBe(11);
    expect(notices.at(-1)?.id).toBe(30);
  });

  it('removes a dismissed notice and keeps numbering upwards', () => {
    const store = openStore();
    store.execute('trim-clip', renaming('One', [noticeOf(1), noticeOf(2)]));

    store.dismissNotice(1);
    store.execute('trim-clip', renaming('Two', [noticeOf(3)]));

    expect(store.getState().notices.map((entry) => entry.id)).toEqual([2, 3]);
  });

  it('changes nothing when the notice to dismiss is unknown', () => {
    const store = openStore();
    store.execute('trim-clip', renaming('One', [noticeOf(1)]));
    const before = store.getState();
    const calls = record(store);

    store.dismissNotice(7);

    expect(store.getState()).toBe(before);
    expect(calls).toHaveLength(0);
  });
});

describe('diagnostics (ST9)', () => {
  function diagnostic(key: string, message = key): Diagnostic {
    return { key, kind: 'job', code: 'probe-failed', message };
  }

  it('keeps reports oldest first', () => {
    const store = openStore();

    store.reportDiagnostic(diagnostic('a'));
    store.reportDiagnostic(diagnostic('b'));

    expect(store.getState().diagnostics.map((entry) => entry.key)).toEqual(['a', 'b']);
  });

  it('replaces a report with the same key and moves it to the end', () => {
    const store = openStore();
    store.reportDiagnostic(diagnostic('a'));
    store.reportDiagnostic(diagnostic('b'));

    store.reportDiagnostic(diagnostic('a', 'again'));

    expect(store.getState().diagnostics).toEqual([diagnostic('b'), diagnostic('a', 'again')]);
  });

  it('keeps the newest DIAGNOSTIC_LIMIT', () => {
    const store = openStore();

    for (let n = 1; n <= 55; n++) store.reportDiagnostic(diagnostic(`key-${n}`));

    const keys = store.getState().diagnostics.map((entry) => entry.key);
    expect(DIAGNOSTIC_LIMIT).toBe(50);
    expect(keys).toHaveLength(50);
    expect([keys[0], keys.at(-1)]).toEqual(['key-6', 'key-55']);
  });

  it('keeps the fingerprint of a report', () => {
    const store = openStore();

    store.reportDiagnostic({ ...diagnostic('a'), fingerprint: fingerprint('a') });

    expect(store.getState().diagnostics[0]?.fingerprint).toBe(fingerprint('a'));
  });

  it('keeps a playback report like the others, by key and in order', () => {
    const store = openStore();
    const playback: Diagnostic = {
      key: 'playback:host-failed',
      kind: 'playback',
      code: 'feeder-failed',
      message: 'the feeding worker stopped',
    };

    store.reportDiagnostic(diagnostic('a'));
    store.reportDiagnostic(playback);
    store.reportDiagnostic({ ...playback, code: 'processor-failed' });

    expect(store.getState().diagnostics).toEqual([
      diagnostic('a'),
      { ...playback, code: 'processor-failed' },
    ]);
  });

  it('removes a dismissed report, and ignores an unknown key', () => {
    const store = openStore();
    store.reportDiagnostic(diagnostic('a'));
    store.reportDiagnostic(diagnostic('b'));
    const calls = record(store);

    store.dismissDiagnostic('a');
    store.dismissDiagnostic('a');

    expect(store.getState().diagnostics.map((entry) => entry.key)).toEqual(['b']);
    expect(calls).toHaveLength(1);
  });

  it('survives a closed document, as notices do', () => {
    const store = openStore();
    store.execute('trim-clip', renaming('One', [noticeOf(1)]));
    store.reportDiagnostic(diagnostic('a'));

    store.setDocument(undefined);

    expect([store.getState().notices.length, store.getState().diagnostics.length]).toEqual([1, 1]);
  });
});

describe('immutability (ST11)', () => {
  it('lets every action run on frozen state and leaves the earlier states as they were', () => {
    const store = openStore();
    const frozen: AppState<Profile>[] = [];
    store.subscribe((state) => {
      Object.freeze(state);
      Object.freeze(state.selection);
      Object.freeze(state.notices);
      Object.freeze(state.diagnostics);
      if (state.document !== undefined) Object.freeze(state.document);
      frozen.push(state);
    });
    const first = store.getState();
    const firstHistory = first.document?.history;

    const run = () => {
      store.select(clipIds('clip-1'));
      store.execute('trim-clip', renaming('One', [noticeOf(1)]));
      store.beginGesture();
      store.updateGesture(renaming('Two', [noticeOf(2)]));
      store.commitGesture('trim-clip');
      store.undo();
      store.redo();
      store.reportDiagnostic({ key: 'k', kind: 'job', code: 'c', message: 'm' });
      store.dismissNotice(1);
      store.dismissDiagnostic('k');
    };

    expect(run).not.toThrow();
    expect(frozen.length).toBeGreaterThan(8);
    expect(first.document?.history).toBe(firstHistory);
    expect(first.selection).toEqual([]);
    expect(first.notices).toEqual([]);
  });
});

describe('a read-only document (RO1, RO2, RO5, RO6)', () => {
  const actions: readonly [string, (store: Store, command: Command) => unknown][] = [
    ['execute', (store, command) => store.execute('trim-clip', command)],
    ['undo', (store) => store.undo()],
    ['redo', (store) => store.redo()],
    ['beginGesture', (store) => store.beginGesture()],
    ['updateGesture', (store, command) => store.updateGesture(command)],
    ['commitGesture', (store) => store.commitGesture('trim-clip')],
    ['cancelGesture', (store) => store.cancelGesture()],
  ];

  it.each(actions)(
    'refuses %s with read-only, calls no command, and changes nothing',
    (_label, act) => {
      const store = openReadOnlyStore();
      const before = store.getState();
      const calls = record(store);
      const command = counting(renaming('No'));

      expect(act(store, command.command)).toEqual({ ok: false, refused: 'read-only' });
      expect(command.calls).toEqual([]);
      expect(store.getState()).toBe(before);
      expect(calls).toHaveLength(0);
    },
  );

  it('creates no history, even for a project core’s createHistory would refuse', () => {
    const store = openReadOnlyStore();

    expect(store.getState().document?.history).toBeUndefined();
    expect(() => createHistory(revisionOf(store))).toThrow(
      expect.objectContaining({ code: 'not-current-version' }),
    );
  });

  it('keeps the flag and the reason through every refusal', () => {
    const store = openReadOnlyStore();

    for (const [, act] of actions) act(store, renaming('No'));
    store.select(clipIds('clip-1'));

    expect(store.getState().document).toMatchObject({
      readOnly: readOnlyReason,
      history: undefined,
      dirty: false,
    });
  });

  it('keeps the project to play and export as the revision', () => {
    const project = { ...startProject(), schemaVersion: 2 };
    const store = createAppStateStore<Profile>();

    store.setDocument({ project, readOnly: readOnlyReason, file: undefined, clean: true });

    expect(store.getState().document?.revision).toBe(project);
  });

  it('is replaced by an editable document without a prompt, as a new one', () => {
    const store = openReadOnlyStore();

    store.setDocument({ project: startProject(), file: undefined, clean: true });

    expect(store.getState().document?.readOnly).toBeUndefined();
    expect(store.execute('trim-clip', renaming('Yes')).ok).toBe(true);
  });
});

type Op =
  | { readonly kind: 'execute'; readonly name: CommandName; readonly command: Command }
  | { readonly kind: 'update'; readonly command: Command }
  | { readonly kind: 'commit'; readonly name: CommandName }
  | { readonly kind: 'undo' | 'redo' | 'begin' | 'cancel' }
  | { readonly kind: 'select'; readonly ids: readonly ClipId[] };

function memoized(command: Command): Command {
  const cache = new WeakMap<Project, CommandResult>();
  return (project) => {
    const cached = cache.get(project) ?? command(project);
    cache.set(project, cached);
    return cached;
  };
}

function pick<T>(next: () => number, items: readonly T[]): T | undefined {
  return items[Math.floor(next() * items.length)];
}

function between(next: () => number, low: number, high: number): number {
  return low + Math.floor(next() * (high - low + 1));
}

const crossfadeId = 'transition.crossfade@1';

function randomCommand(
  next: () => number,
  project: Project,
  newId: () => string,
): { readonly name: CommandName; readonly command: Command } {
  const clip = pick(next, project.sequence);
  const videos = project.sequence.filter((candidate) => candidate.kind === 'video');
  const photos = project.sequence.filter((candidate) => candidate.kind === 'photo');
  const kind = between(next, 0, 6);

  const video = pick(next, videos);
  if (kind === 0 && video !== undefined) {
    const inPoint = between(next, 0, 6 * S);
    const out = inPoint + between(next, 1, 8 * S);
    return {
      name: 'trim-clip',
      command: memoized((p) => trimClip(p, { clipId: video.id, in: inPoint, out })),
    };
  }
  const photo = pick(next, photos);
  if (kind === 1 && photo !== undefined) {
    const duration = between(next, 50_000, 8 * S);
    return {
      name: 'set-clip-duration',
      command: memoized((p) => setClipDuration(p, { clipId: photo.id, duration })),
    };
  }
  if (kind === 2 && clip !== undefined) {
    const choice = between(next, 0, 2);
    const duration = choice === 1 ? undefined : between(next, 1, 2 * S);
    const transition = choice === 0 ? undefined : { id: crossfadeId, duration };
    return {
      name: 'set-transition',
      command: memoized((p) => setTransition(p, { clipId: clip.id, transition })),
    };
  }
  if (kind === 3 && clip !== undefined) {
    return {
      name: 'remove-clips',
      command: memoized((p) => removeClips(p, { clipIds: [clip.id] })),
    };
  }
  if (kind === 4 && clip !== undefined) {
    const to = between(next, 0, Math.max(0, project.sequence.length - 1));
    return {
      name: 'reorder-clips',
      command: memoized((p) => reorderClips(p, { clipIds: [clip.id], to })),
    };
  }
  if (kind === 5 && photo !== undefined) {
    const size = between(next, 20, 100) / 100;
    const panZoom =
      between(next, 0, 3) === 0
        ? undefined
        : {
            presetId: 'panzoom.slow-zoom@1',
            start: { x: 0, y: 0, width: 1, height: 1 },
            end: { x: (1 - size) / 2, y: (1 - size) / 2, width: size, height: size },
          };
    return {
      name: 'set-pan-zoom',
      command: memoized((p) => setPanZoom(p, { clipId: photo.id, panZoom })),
    };
  }
  if (kind === 6) {
    const start = between(next, 0, 10 * S);
    return {
      name: 'move-music-clip',
      command: memoized((p) => moveMusicClip(p, { clipId: asClipId('music-clip-1'), start })),
    };
  }
  const at = between(next, 0, project.sequence.length);
  return {
    name: 'add-clips',
    command: memoized((p) =>
      addClips(p, { at, clips: [{ kind: 'photo', assetId: asAssetId('photo-2') }] }, { newId }),
    ),
  };
}

function randomOp(next: () => number, project: Project, newId: () => string): Op {
  const roll = between(next, 0, 99);
  if (roll < 38) return { kind: 'execute', ...randomCommand(next, project, newId) };
  if (roll < 50) return { kind: 'undo' };
  if (roll < 58) return { kind: 'redo' };
  if (roll < 68) return { kind: 'begin' };
  if (roll < 83) return { kind: 'update', command: randomCommand(next, project, newId).command };
  if (roll < 91) return { kind: 'commit', name: randomCommand(next, project, newId).name };
  if (roll < 95) return { kind: 'cancel' };
  const ids = [...project.sequence.map((clip) => clip.id), asClipId('music-clip-1')];
  return { kind: 'select', ids: ids.filter(() => next() < 0.5) };
}

function applyToStore(store: Store, op: Op): unknown {
  switch (op.kind) {
    case 'execute':
      return store.execute(op.name, op.command);
    case 'update':
      return store.updateGesture(op.command);
    case 'commit':
      return store.commitGesture(op.name);
    case 'undo':
      return store.undo();
    case 'redo':
      return store.redo();
    case 'begin':
      return store.beginGesture();
    case 'cancel':
      return store.cancelGesture();
    case 'select':
      store.select(op.ids);
      return undefined;
  }
}

/** What core's history alone does; the store refuses what core would throw on. */
function applyToCore(history: History, op: Op): History {
  const inGesture = history.gesture !== undefined;
  switch (op.kind) {
    case 'execute':
      return inGesture ? history : execute(history, op.name, op.command).history;
    case 'update':
      return inGesture ? updateGesture(history, op.command).history : history;
    case 'commit':
      return inGesture ? commitGesture(history, op.name) : history;
    case 'undo':
      return undo(history);
    case 'redo':
      return redo(history);
    case 'begin':
      return inGesture ? history : beginGesture(history);
    case 'cancel':
      return inGesture ? cancelGesture(history) : history;
    case 'select':
      return history;
  }
}

function expectedRefusal(history: History, op: Op): unknown {
  const inGesture = history.gesture !== undefined;
  if ((op.kind === 'execute' || op.kind === 'begin') && inGesture) {
    return { ok: false, refused: 'gesture-active' };
  }
  if ((op.kind === 'update' || op.kind === 'commit' || op.kind === 'cancel') && !inGesture) {
    return { ok: false, refused: 'no-gesture' };
  }
  return undefined;
}

function historyProblems(actual: History, expected: History): string[] {
  const problems: string[] = [];
  if (actual.present !== expected.present) problems.push('present differs');
  if (actual.limit !== expected.limit) problems.push('limit differs');
  for (const side of ['past', 'future'] as const) {
    if (actual[side].length !== expected[side].length) problems.push(`${side} length differs`);
    actual[side].forEach((step, index) => {
      const other = expected[side][index];
      if (step.project !== other?.project) problems.push(`${side}[${index}] revision differs`);
      if (step.name !== other?.name) problems.push(`${side}[${index}] name differs`);
    });
  }
  if (actual.gesture?.base !== expected.gesture?.base) problems.push('gesture base differs');
  if (actual.gesture?.transient !== expected.gesture?.transient) {
    problems.push('gesture transient differs');
  }
  return problems;
}

function selectionProblems(state: AppState<Profile>): string[] {
  const revision = state.document?.revision;
  const present = new Set<string>([
    ...(revision?.sequence.map((clip) => clip.id) ?? []),
    ...(revision?.music.flatMap((track) => track.clips.map((clip) => clip.id)) ?? []),
    ...(revision?.narration.clips.map((clip) => clip.id) ?? []),
  ]);
  const problems = state.selection.filter((id) => !present.has(id)).map((id) => `${id} is gone`);
  if (new Set(state.selection).size !== state.selection.length) problems.push('duplicate IDs');
  return problems;
}

describe('the store against core’s history alone (ST2)', () => {
  it.each([1, 2, 3, 4, 5, 6])(
    'holds the same history, by identity, after every step of seeded walk %s',
    (seed) => {
      const start = startProject();
      const store = openStore(start);
      let core = createHistory(start);
      const next = mulberry32(seed);
      let counter = 0;
      const newId = () => `walk-${++counter}`;
      const problems: string[] = [];
      const seen = new Set<string>();
      let entries = 0;

      for (let step = 0; step < 300; step++) {
        const op = randomOp(next, core.present, newId);
        const refusal = expectedRefusal(core, op);
        const answer = applyToStore(store, op);
        const before = core;
        core = applyToCore(core, op);
        if (core.present !== before.present) entries++;
        seen.add(refusal === undefined ? op.kind : `${op.kind}:refused`);

        const label = `seed ${seed} step ${step} ${op.kind}`;
        if (refusal !== undefined && JSON.stringify(answer) !== JSON.stringify(refusal)) {
          problems.push(`${label}: answered ${JSON.stringify(answer)}`);
        }
        problems.push(...historyProblems(historyOf(store), core).map((p) => `${label}: ${p}`));
        if (revisionOf(store) !== currentRevision(core)) problems.push(`${label}: revision`);
        const dirty = core.present !== start;
        if (store.getState().document?.dirty !== dirty) problems.push(`${label}: dirty`);
        problems.push(...selectionProblems(store.getState()).map((p) => `${label}: ${p}`));
      }

      expect(problems).toEqual([]);
      expect([...seen].sort()).toEqual(
        expect.arrayContaining([
          'begin',
          'begin:refused',
          'cancel',
          'commit',
          'execute',
          'execute:refused',
          'redo',
          'undo',
          'update',
          'update:refused',
        ]),
      );
      expect(entries).toBeGreaterThan(20);
    },
  );

  it('runs the same script through the store and through core and gets the same history', () => {
    const start = startProject();
    const store = openStore(start);
    let core = createHistory(start);
    const script: Op[] = [
      { kind: 'execute', name: 'trim-clip', command: memoized(trim(2 * S, 8 * S)) },
      { kind: 'begin' },
      { kind: 'update', command: memoized(trim(3 * S, 8 * S)) },
      { kind: 'update', command: memoized(trim(3 * S, 7 * S)) },
      { kind: 'commit', name: 'trim-clip' },
      { kind: 'undo' },
      { kind: 'undo' },
      { kind: 'redo' },
      { kind: 'begin' },
      { kind: 'update', command: memoized(trim(4 * S, 7 * S)) },
      { kind: 'undo' },
      { kind: 'redo' },
      { kind: 'execute', name: 'trim-clip', command: memoized(trim(1 * S, 7 * S)) },
      { kind: 'undo' },
    ];

    for (const op of script) {
      applyToStore(store, op);
      core = applyToCore(core, op);
      expect(historyProblems(historyOf(store), core)).toEqual([]);
    }
  });
});
