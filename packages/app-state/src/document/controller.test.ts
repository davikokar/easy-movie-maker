import { describe, expect, it } from 'vitest';

import { asAssetId, asClipId, parseProjectFile, serializeProject } from '@moviemaker/core';
import type { CommandResult, PhotoAsset, Project, ReadOnlyReason } from '@moviemaker/core';
import type {
  PlatformFailure,
  PlatformResult,
  ProjectEntry,
  ProjectFiles,
} from '@moviemaker/platform';
import { createFakePlatform } from '@moviemaker/platform/testing';
import type { FakePlatform } from '@moviemaker/platform/testing';

import type { AppState } from '../store/state';
import { createAppStateStore } from '../store/store';
import type { InternalAppStateStore } from '../store/store';
import { NO_RECOVERY_COPY, createDocumentController } from './controller';
import type {
  DocumentFailure,
  DocumentResult,
  InternalDocumentController,
  RecoveryCopyPort,
  RecoveryOffer,
} from './controller';

const S = 1_000_000;

interface Profile {
  readonly tag: string;
}

type Store = InternalAppStateStore<Profile>;

const clipId = asClipId('clip-1');

const someEntry: ProjectEntry = {
  location: 'memory://projects/trip.mmproj',
  name: 'trip.mmproj',
  modified: 1,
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
    id: 'project-controller-tests',
    name,
    canvas: { aspect: { w: 16, h: 9 }, background: 'black' },
    defaultFit: 'fit',
    assets: { [photo.id]: photo },
    sequence: [
      {
        kind: 'photo',
        id: clipId,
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

const NEWER: ReadOnlyReason = {
  code: 'newer-schema-version',
  fileVersion: 2,
  supportedVersion: 1,
};

function newerText(project: Project): string {
  return serializeProject(project).replace('"schemaVersion": 1', '"schemaVersion": 2');
}

function renaming(name: string): (project: Project) => CommandResult {
  return (project) => ({ ok: true, project: { ...project, name }, notices: [], created: [] });
}

function edit(store: Store, name: string): void {
  const answer = store.execute('trim-clip', renaming(name));
  expect(answer.ok).toBe(true);
}

function must<T>(result: PlatformResult<T>): T {
  if (!result.ok) throw new Error(`setup failed: ${result.failure.code}`);
  return result.value;
}

function failureOf(result: DocumentResult<unknown>): DocumentFailure {
  if (result.ok) throw new Error('expected a failure, but the operation succeeded');
  return result.failure;
}

function valueOf<T>(result: DocumentResult<T>): T {
  if (!result.ok) throw new Error(`expected success, got ${result.failure.code}`);
  return result.value;
}

interface Calls {
  readonly reads: string[];
  readonly writes: { readonly location: string; readonly text: string }[];
  readonly chooses: string[];
}

interface Setup {
  readonly platform: FakePlatform;
  readonly store: Store;
  readonly controller: InternalDocumentController;
  readonly calls: Calls;
  readonly copy: { deletions: number };
  /** Makes every later ProjectFiles call wait, after being recorded, until the answer is called. */
  readonly block: () => () => void;
}

interface SetupOptions {
  readonly files?: (files: ProjectFiles) => ProjectFiles;
  /** Replaces parts of the recovery copy port: the offer, its text, a rejection. */
  readonly port?: Partial<RecoveryCopyPort>;
  readonly copyDelete?: () => Promise<PlatformFailure | undefined>;
}

function setup(options: SetupOptions = {}): Setup {
  const platform = createFakePlatform({ now: () => 5_000 });
  const calls: Calls = { reads: [], writes: [], chooses: [] };
  const copy = { deletions: 0 };
  const inner = platform.projectFiles;
  let blocked: Promise<void> | undefined;
  const waiting = async (): Promise<void> => {
    if (blocked !== undefined) await blocked;
  };
  const block = (): (() => void) => {
    let release = (): void => undefined;
    blocked = new Promise<void>((resolve) => {
      release = () => {
        blocked = undefined;
        resolve();
      };
    });
    return release;
  };
  const recorded: ProjectFiles = {
    list: () => inner.list(),
    chooseToOpen: () => inner.chooseToOpen(),
    async chooseToSave(name) {
      calls.chooses.push(name);
      await waiting();
      return inner.chooseToSave(name);
    },
    async read(location) {
      calls.reads.push(location);
      await waiting();
      return inner.read(location);
    },
    async write(location, text) {
      calls.writes.push({ location, text });
      await waiting();
      return inner.write(location, text);
    },
  };
  const recoveryCopy: RecoveryCopyPort = {
    ...NO_RECOVERY_COPY,
    async delete() {
      copy.deletions += 1;
      return options.copyDelete === undefined ? undefined : options.copyDelete();
    },
    ...options.port,
  };
  const store = createAppStateStore<Profile>();
  const controller = createDocumentController({
    store,
    projectFiles: options.files === undefined ? recorded : options.files(recorded),
    recoveryCopy,
  });
  return { platform, store, controller, calls, copy, block };
}

/** A project file in the fake storage, written without the controller. */
async function seedFile(
  platform: FakePlatform,
  text: string,
  name = 'trip',
): Promise<ProjectEntry> {
  const chosen = must(await platform.projectFiles.chooseToSave(name));
  return must(await platform.projectFiles.write(chosen.location, text));
}

/** A clean document opened from a saved file, as an app's Open leaves it. */
async function openSaved(
  name = 'Trip',
): Promise<Setup & { readonly entry: ProjectEntry; readonly project: Project }> {
  const context = setup();
  const project = projectNamed(name);
  const entry = await seedFile(context.platform, serializeProject(project));
  valueOf(await context.controller.open(entry.location));
  context.calls.reads.length = 0;
  return { ...context, entry, project };
}

function documentOf(store: Store) {
  const document = store.getState().document;
  if (document === undefined) throw new Error('expected an open document');
  return document;
}

function presentOf(store: Store): Project {
  const history = documentOf(store).history;
  if (history === undefined) throw new Error('expected an editable document');
  return history.present;
}

function textAt(platform: FakePlatform, location: string): string {
  const file = platform.memory.files.get(location);
  if (file === undefined) throw new Error(`no file at ${location}`);
  return new TextDecoder().decode(file.bytes);
}

describe('the project of these tests', () => {
  it('is a valid project', () => {
    const result = parseProjectFile(serializeProject(projectNamed('Valid')));

    expect(result).toMatchObject({ ok: true });
  });

  it('reads as read-only once its schema version is rewritten to 2', () => {
    const result = parseProjectFile(newerText(projectNamed('Newer')));

    expect(result.ok && result.readOnly).toEqual(NEWER);
  });
});

describe('newDocument (DC3, DC8)', () => {
  it('opens the project clean, with core’s history over it and no file', async () => {
    const { store, controller } = setup();
    const project = projectNamed('New');

    const result = await controller.newDocument(project);

    const document = documentOf(store);
    expect(result).toEqual({ ok: true, value: undefined });
    expect(document.history?.present).toBe(project);
    expect(document.revision).toBe(project);
    expect(document.cleanRevision).toBe(project);
    expect([document.dirty, document.file, document.readOnly]).toEqual([
      false,
      undefined,
      undefined,
    ]);
  });

  it('replaces an open document and clears the selection', async () => {
    const { store, controller } = setup();
    await controller.newDocument(projectNamed('First'));
    store.select([clipId]);
    const second = projectNamed('Second');

    await controller.newDocument(second);

    expect(documentOf(store).revision).toBe(second);
    expect(store.getState().selection).toEqual([]);
  });

  it('answers unsaved-changes on a dirty document, changing nothing and deleting no copy', async () => {
    const { store, controller, copy } = setup();
    await controller.newDocument(projectNamed('First'));
    edit(store, 'Edited');
    const before = store.getState();
    const states: AppState<Profile>[] = [];
    store.subscribe((state) => states.push(state));

    const result = await controller.newDocument(projectNamed('Second'));

    expect(failureOf(result)).toEqual({ code: 'unsaved-changes' });
    expect(store.getState()).toBe(before);
    expect(states).toEqual([]);
    expect(copy.deletions).toBe(0);
  });

  it('replaces a dirty document when told to discard, and deletes the recovery copy once', async () => {
    const { store, controller, copy } = setup();
    await controller.newDocument(projectNamed('First'));
    edit(store, 'Edited');
    const second = projectNamed('Second');

    const result = await controller.newDocument(second, { discard: true });

    expect(result.ok).toBe(true);
    expect(documentOf(store).revision).toBe(second);
    expect(documentOf(store).dirty).toBe(false);
    expect(copy.deletions).toBe(1);
  });

  it('replaces a clean document without asking, and deletes no copy', async () => {
    const { store, controller, copy } = setup();
    await controller.newDocument(projectNamed('First'));
    const second = projectNamed('Second');

    const result = await controller.newDocument(second);

    expect(result.ok).toBe(true);
    expect(documentOf(store).revision).toBe(second);
    expect(copy.deletions).toBe(0);
  });
});

describe('open (DC2, RO1, RO5)', () => {
  it('opens an editable file with core’s history, the entry as the file, and clean', async () => {
    const { platform, store, controller } = setup();
    const project = projectNamed('Trip');
    const entry = await seedFile(platform, serializeProject(project));

    const result = await controller.open(entry.location);

    const document = documentOf(store);
    expect(valueOf(result)).toEqual(entry);
    expect(document.file).toEqual(entry);
    expect(document.history?.present).toEqual(project);
    expect(document.cleanRevision).toBe(document.history?.present);
    expect([document.dirty, document.readOnly]).toEqual([false, undefined]);
  });

  it('opens a file newer than the app read-only: its reason kept, no history, not dirty', async () => {
    const { platform, store, controller } = setup();
    const project = projectNamed('Newer');
    const entry = await seedFile(platform, newerText(project));

    const result = await controller.open(entry.location);

    const document = documentOf(store);
    expect(valueOf(result)).toEqual(entry);
    expect(document.readOnly).toEqual(NEWER);
    expect(document.history).toBeUndefined();
    expect(document.dirty).toBe(false);
    expect(document.revision).toEqual({ ...project, schemaVersion: 2 });
  });

  it('keeps the reason through refused edits and a selection, and allows the selection', async () => {
    const { platform, store, controller } = setup();
    const entry = await seedFile(platform, newerText(projectNamed('Newer')));
    await controller.open(entry.location);

    const answer = store.execute('trim-clip', renaming('Edited'));
    store.select([clipId]);

    expect(answer).toEqual({ ok: false, refused: 'read-only' });
    expect(documentOf(store).readOnly).toEqual(NEWER);
    expect(store.getState().selection).toEqual([clipId]);
  });

  it('answers invalid-file with core’s error and changes nothing for text that is no JSON', async () => {
    const { platform, store, controller } = setup();
    await controller.newDocument(projectNamed('Current'));
    const entry = await seedFile(platform, '{ not json');
    const before = store.getState();
    const states: AppState<Profile>[] = [];
    store.subscribe((state) => states.push(state));

    const failure = failureOf(await controller.open(entry.location));

    expect(failure.code).toBe('invalid-file');
    expect(failure.code === 'invalid-file' && failure.error.code).toBe('invalid-json');
    expect(store.getState()).toBe(before);
    expect(states).toEqual([]);
  });

  it('answers invalid-file for an editable file that breaks the model, the document unchanged', async () => {
    const { platform, store, controller } = setup();
    const current = projectNamed('Current');
    await controller.newDocument(current);
    const broken = serializeProject(projectNamed('Broken')).replace('"fit"', '"stretch"');
    const entry = await seedFile(platform, broken);

    const failure = failureOf(await controller.open(entry.location));

    expect(failure.code === 'invalid-file' && failure.error.code).toBe('invalid-project');
    expect(documentOf(store).revision).toBe(current);
  });

  it('answers invalid-file for a newer file whose known fields do not validate', async () => {
    const { platform, controller } = setup();
    const entry = await seedFile(platform, '{ "schemaVersion": 2 }');

    const failure = failureOf(await controller.open(entry.location));

    expect(failure.code === 'invalid-file' && failure.error.code).toBe('unreadable-newer-version');
  });

  it('keeps the recovery copy when a discarding open fails to parse', async () => {
    const { platform, store, controller, copy } = setup();
    await controller.newDocument(projectNamed('Current'));
    edit(store, 'Edited');
    const entry = await seedFile(platform, '[]');

    const result = await controller.open(entry.location, { discard: true });

    expect(failureOf(result).code).toBe('invalid-file');
    expect(documentOf(store).dirty).toBe(true);
    expect(copy.deletions).toBe(0);
  });

  it('answers the platform’s failure, changing nothing, for a file that is not there', async () => {
    const { platform, store, controller } = setup();
    const current = projectNamed('Current');
    await controller.newDocument(current);
    const gone = await seedFile(platform, serializeProject(projectNamed('Gone')));
    platform.memory.files.delete(gone.location);

    const failure = failureOf(await controller.open(gone.location));

    expect(failure.code === 'platform' && failure.failure.code).toBe('not-found');
    expect(documentOf(store).revision).toBe(current);
  });

  it('answers unsaved-changes on a dirty document without reading the file', async () => {
    const { platform, store, controller, calls } = setup();
    const entry = await seedFile(platform, serializeProject(projectNamed('Other')));
    await controller.newDocument(projectNamed('Current'));
    edit(store, 'Edited');

    const result = await controller.open(entry.location);

    expect(failureOf(result)).toEqual({ code: 'unsaved-changes' });
    expect(calls.reads).toEqual([]);
  });

  it('opens over a dirty document when told to discard, and deletes the recovery copy', async () => {
    const { platform, store, controller, copy } = setup();
    const entry = await seedFile(platform, serializeProject(projectNamed('Other')));
    await controller.newDocument(projectNamed('Current'));
    edit(store, 'Edited');

    const result = await controller.open(entry.location, { discard: true });

    expect(result.ok).toBe(true);
    expect(documentOf(store).file).toEqual(entry);
    expect(documentOf(store).dirty).toBe(false);
    expect(copy.deletions).toBe(1);
  });

  it('answers unsaved-changes when the document became dirty while the file was read', async () => {
    const { platform, store, controller, block } = setup();
    const entry = await seedFile(platform, serializeProject(projectNamed('Other')));
    await controller.newDocument(projectNamed('Current'));
    const release = block();

    const pending = controller.open(entry.location);
    edit(store, 'Edited');
    release();
    const result = await pending;

    expect(failureOf(result)).toEqual({ code: 'unsaved-changes' });
    expect(documentOf(store).revision.name).toBe('Edited');
  });

  it('clears the selection of the document it replaces', async () => {
    const { platform, store, controller } = setup();
    await controller.newDocument(projectNamed('Current'));
    store.select([clipId]);
    const entry = await seedFile(platform, serializeProject(projectNamed('Other')));

    await controller.open(entry.location);

    expect(store.getState().selection).toEqual([]);
  });
});

describe('save (DC4, DC5, DC7, RO3)', () => {
  it('writes the serialised present revision once, at the document’s file', async () => {
    const { platform, store, controller, calls, entry } = await openSaved();
    edit(store, 'Edited');

    const result = await controller.save();

    expect(valueOf(result).location).toBe(entry.location);
    expect(calls.writes).toEqual([
      { location: entry.location, text: serializeProject(presentOf(store)) },
    ]);
    expect(textAt(platform, entry.location)).toBe(serializeProject(presentOf(store)));
  });

  it('marks the document clean at the written revision, with the answered entry as its file', async () => {
    const { store, controller } = await openSaved();
    edit(store, 'Edited');
    const written = presentOf(store);

    const result = await controller.save();

    const document = documentOf(store);
    expect(document.cleanRevision).toBe(written);
    expect(document.dirty).toBe(false);
    expect(document.file).toEqual(valueOf(result));
    expect(document.file?.modified).toBe(5_000);
  });

  it('keeps the history, so an undo after Save is possible and makes the document dirty again', async () => {
    const { store, controller, project } = await openSaved();
    edit(store, 'Edited');
    await controller.save();

    const answer = store.undo();

    expect(answer.ok).toBe(true);
    expect(documentOf(store).revision).toEqual(project);
    expect(documentOf(store).dirty).toBe(true);
  });

  it('writes the last committed revision during a gesture, never the transient one', async () => {
    const { platform, store, controller, entry } = await openSaved();
    edit(store, 'Committed');
    store.beginGesture();
    store.updateGesture(renaming('Transient'));

    await controller.save();

    expect(parseProjectFile(textAt(platform, entry.location))).toMatchObject({
      project: { name: 'Committed' },
    });
    expect(documentOf(store).revision.name).toBe('Transient');
    expect(documentOf(store).dirty).toBe(false);
  });

  it('writes the present taken when it started: an edit during the write leaves the document dirty', async () => {
    const { store, controller, calls, block } = await openSaved();
    edit(store, 'First');
    const first = presentOf(store);
    const release = block();

    const pending = controller.save();
    edit(store, 'Second');
    release();
    await pending;

    expect(calls.writes.map((write) => parseProjectFile(write.text))).toMatchObject([
      { project: { name: 'First' } },
    ]);
    expect(documentOf(store).cleanRevision).toBe(first);
    expect(documentOf(store).dirty).toBe(true);
  });

  it('is Save As for a document without a file: the project name is suggested, the chosen entry becomes the file', async () => {
    const { platform, store, controller, calls } = setup();
    await controller.newDocument(projectNamed('Holiday'));
    edit(store, 'Holiday 2');

    const result = await controller.save();

    const entry = valueOf(result);
    expect(calls.chooses).toEqual(['Holiday 2']);
    expect(documentOf(store).file).toEqual(entry);
    expect(documentOf(store).dirty).toBe(false);
    expect(textAt(platform, entry.location)).toBe(serializeProject(presentOf(store)));
  });

  it('deletes the recovery copy once after a successful Save', async () => {
    const { store, controller, copy } = await openSaved();
    edit(store, 'Edited');

    await controller.save();

    expect(copy.deletions).toBe(1);
  });

  it('changes nothing when the write fails: still dirty, the old file untouched, the copy kept', async () => {
    const { platform, store, controller, copy, entry } = await openSaved();
    edit(store, 'Edited');
    const before = documentOf(store);
    const oldText = textAt(platform, entry.location);
    platform.projectFiles.interruptNextWrite();

    const failure = failureOf(await controller.save());

    expect(failure.code === 'platform' && failure.failure.code).toBe('io-error');
    expect(documentOf(store)).toBe(before);
    expect(documentOf(store).dirty).toBe(true);
    expect(textAt(platform, entry.location)).toBe(oldText);
    expect(copy.deletions).toBe(0);
  });

  it('answers the platform’s failure for a document without a file when the dialog is cancelled', async () => {
    const cancelled: PlatformFailure = { code: 'cancelled', message: 'The user cancelled' };
    const { store, controller, calls } = setup({
      files: (files) => ({
        ...files,
        chooseToSave: () => Promise.resolve({ ok: false, failure: cancelled }),
      }),
    });
    await controller.newDocument(projectNamed('Holiday'));

    const failure = failureOf(await controller.save());

    expect(failure).toEqual({ code: 'platform', failure: cancelled });
    expect(calls.writes).toEqual([]);
    expect(documentOf(store).file).toBeUndefined();
  });

  it('opens no writer: the storage holds only the project file, after a success and after a failure', async () => {
    const { platform, store, controller, entry } = await openSaved();
    edit(store, 'Edited');
    platform.projectFiles.interruptNextWrite();
    await controller.save();
    edit(store, 'Edited again');

    await controller.save();

    expect([...platform.memory.files.keys()]).toEqual([entry.location]);
  });

  it('succeeds and reports a document diagnostic when the recovery copy cannot be deleted', async () => {
    const failure: PlatformFailure = { code: 'io-error', message: 'disk on fire' };
    const { store, controller } = setup({ copyDelete: () => Promise.resolve(failure) });
    await controller.newDocument(projectNamed('Holiday'));
    edit(store, 'Edited');

    const result = await controller.save();

    expect(result.ok).toBe(true);
    expect(documentOf(store).dirty).toBe(false);
    expect(store.getState().diagnostics).toMatchObject([
      { kind: 'document', code: 'recovery-copy-delete-failed' },
    ]);
  });

  it('succeeds and reports the diagnostic when the deletion rejects', async () => {
    const { store, controller } = setup({
      copyDelete: () => Promise.reject(new Error('port broke')),
    });
    await controller.newDocument(projectNamed('Holiday'));

    const result = await controller.save();

    expect(result.ok).toBe(true);
    expect(store.getState().diagnostics.map((diagnostic) => diagnostic.message)).toEqual([
      expect.stringContaining('port broke'),
    ]);
  });

  it('answers no-document without a document', async () => {
    const { controller, calls } = setup();

    const result = await controller.save();

    expect(failureOf(result)).toEqual({ code: 'no-document' });
    expect(calls.chooses).toEqual([]);
  });

  it('refuses a read-only document with its reason, before any dialog or write, the storage unchanged', async () => {
    const { platform, store, controller, calls } = setup();
    const entry = await seedFile(platform, newerText(projectNamed('Newer')));
    await controller.open(entry.location);
    const before = new Map(platform.memory.files);

    const result = await controller.save();

    expect(failureOf(result)).toEqual({ code: 'read-only', reason: NEWER });
    expect(calls.chooses).toEqual([]);
    expect(calls.writes).toEqual([]);
    expect(platform.memory.files).toEqual(before);
    expect(documentOf(store).readOnly).toEqual(NEWER);
  });

  it('answers a rejected write as a platform failure, never as an exception, and releases the lock', async () => {
    const { store, controller } = setup({
      files: (files) => ({ ...files, write: () => Promise.reject(new Error('adapter broke')) }),
    });
    store.setDocument({ project: projectNamed('Trip'), file: someEntry, clean: true });

    const failure = failureOf(await controller.save());
    const again = failureOf(await controller.save());

    expect(failure).toEqual({
      code: 'platform',
      failure: { code: 'io-error', message: 'adapter broke' },
    });
    expect(again.code).toBe('platform');
  });

  it('answers a rejected read as a platform failure', async () => {
    const { controller, store } = setup({
      files: (files) => ({ ...files, read: () => Promise.reject(new Error('read broke')) }),
    });
    await controller.newDocument(projectNamed('Current'));

    const failure = failureOf(await controller.open('memory://projects/x.mmproj'));

    expect(failure).toEqual({
      code: 'platform',
      failure: { code: 'io-error', message: 'read broke' },
    });
    expect(documentOf(store).revision.name).toBe('Current');
  });
});

describe('saveAs (DC6, RO3)', () => {
  it('writes at the chosen location and makes its entry the document’s file, the old file untouched', async () => {
    const { platform, store, controller, entry } = await openSaved();
    edit(store, 'Edited');
    const oldText = textAt(platform, entry.location);

    const result = await controller.saveAs('copy');

    const saved = valueOf(result);
    expect(saved.location).not.toBe(entry.location);
    expect(documentOf(store).file).toEqual(saved);
    expect(textAt(platform, saved.location)).toBe(serializeProject(presentOf(store)));
    expect(textAt(platform, entry.location)).toBe(oldText);
  });

  it('asks the dialog for the suggested name, or the project’s name without one', async () => {
    const { controller, calls } = await openSaved('Trip name');

    await controller.saveAs('suggested');
    await controller.saveAs();

    expect(calls.chooses).toEqual(['suggested', 'Trip name']);
  });

  it('marks the document clean at the written revision and deletes the recovery copy', async () => {
    const { store, controller, copy } = await openSaved();
    edit(store, 'Edited');
    const written = presentOf(store);

    await controller.saveAs('copy');

    expect(documentOf(store).cleanRevision).toBe(written);
    expect(documentOf(store).dirty).toBe(false);
    expect(copy.deletions).toBe(1);
  });

  it('writes nothing and keeps the file when the dialog is cancelled', async () => {
    const cancelled: PlatformFailure = { code: 'cancelled', message: 'The user cancelled' };
    const { store, controller, calls } = setup({
      files: (files) => ({
        ...files,
        chooseToSave: () => Promise.resolve({ ok: false, failure: cancelled }),
      }),
    });
    store.setDocument({ project: projectNamed('Trip'), file: someEntry, clean: true });
    edit(store, 'Edited');
    const before = documentOf(store);

    const failure = failureOf(await controller.saveAs('copy'));

    expect(failure).toEqual({ code: 'platform', failure: cancelled });
    expect(calls.writes).toEqual([]);
    expect(documentOf(store)).toBe(before);
  });

  it('keeps the old file and the dirty flag when the write fails', async () => {
    const { platform, store, controller, copy, entry } = await openSaved();
    edit(store, 'Edited');
    platform.projectFiles.interruptNextWrite();

    const failure = failureOf(await controller.saveAs('copy'));

    expect(failure.code).toBe('platform');
    expect(documentOf(store).file).toEqual(entry);
    expect(documentOf(store).dirty).toBe(true);
    expect(copy.deletions).toBe(0);
  });

  it('refuses a read-only document with its reason, before any dialog', async () => {
    const { platform, store, controller, calls } = setup();
    const entry = await seedFile(platform, newerText(projectNamed('Newer')));
    await controller.open(entry.location);

    const result = await controller.saveAs('copy');

    expect(failureOf(result)).toEqual({ code: 'read-only', reason: NEWER });
    expect(calls.chooses).toEqual([]);
    expect(calls.writes).toEqual([]);
    expect(documentOf(store).file).toEqual(entry);
  });

  it('answers no-document without a document', async () => {
    const { controller } = setup();

    const result = await controller.saveAs('copy');

    expect(failureOf(result)).toEqual({ code: 'no-document' });
  });
});

describe('dirty (DC7)', () => {
  it('is clean again after an undo to the opened revision, and dirty after the redo', async () => {
    const { store } = await openSaved();

    edit(store, 'Edited');
    const afterEdit = documentOf(store).dirty;
    store.undo();
    const afterUndo = documentOf(store).dirty;
    store.redo();
    const afterRedo = documentOf(store).dirty;

    expect([afterEdit, afterUndo, afterRedo]).toEqual([true, false, true]);
  });

  it('is not set by a gesture in progress, only by its commit', async () => {
    const { store } = await openSaved();

    store.beginGesture();
    store.updateGesture(renaming('Dragging'));
    const during = documentOf(store).dirty;
    store.commitGesture('trim-clip');
    const after = documentOf(store).dirty;

    expect([during, after]).toEqual([false, true]);
  });

  it('is clean for a new document and for a read-only one', async () => {
    const { platform, store, controller } = setup();
    await controller.newDocument(projectNamed('New'));
    const created = documentOf(store).dirty;
    const entry = await seedFile(platform, newerText(projectNamed('Newer')));
    await controller.open(entry.location);

    expect([created, documentOf(store).dirty]).toEqual([false, false]);
  });
});

describe('close (DC8, DC10, DC11, RO5)', () => {
  it('removes the document and the selection, and keeps notices and diagnostics', async () => {
    const { store, controller } = await openSaved();
    store.select([clipId]);
    store.reportDiagnostic({ key: 'k', kind: 'job', code: 'job-failed', message: 'kept' });

    const result = await controller.close();

    expect(result).toEqual({ ok: true, value: undefined });
    expect(store.getState().document).toBeUndefined();
    expect(store.getState().selection).toEqual([]);
    expect(store.getState().diagnostics.map((diagnostic) => diagnostic.key)).toEqual(['k']);
  });

  it('answers unsaved-changes on a dirty document, changing nothing', async () => {
    const { store, controller, copy } = await openSaved();
    edit(store, 'Edited');
    const before = store.getState();

    const result = await controller.close();

    expect(failureOf(result)).toEqual({ code: 'unsaved-changes' });
    expect(store.getState()).toBe(before);
    expect(copy.deletions).toBe(0);
  });

  it('closes a dirty document when told to discard, and deletes the recovery copy', async () => {
    const { store, controller, copy } = await openSaved();
    edit(store, 'Edited');

    const result = await controller.close({ discard: true });

    expect(result.ok).toBe(true);
    expect(store.getState().document).toBeUndefined();
    expect(copy.deletions).toBe(1);
  });

  it('deletes no copy when a clean document is closed', async () => {
    const { controller, copy } = await openSaved();

    await controller.close();

    expect(copy.deletions).toBe(0);
  });

  it('answers no-document without one', async () => {
    const { controller } = setup();

    const result = await controller.close({ discard: true });

    expect(failureOf(result)).toEqual({ code: 'no-document' });
  });

  it('cancels a gesture in progress first, so no state holds a gesture without a document', async () => {
    const { store, controller } = await openSaved();
    store.beginGesture();
    store.updateGesture(renaming('Dragging'));
    const states: AppState<Profile>[] = [];
    store.subscribe((state) => states.push(state));

    await controller.close();

    expect(states.map((state) => state.document?.history?.gesture !== undefined)).toEqual([
      false,
      false,
    ]);
    expect(states.map((state) => state.document === undefined)).toEqual([false, true]);
  });

  it('is not refused for a read-only document, and a New then needs no discard', async () => {
    const { platform, store, controller } = setup();
    const entry = await seedFile(platform, newerText(projectNamed('Newer')));
    await controller.open(entry.location);

    const closed = await controller.close();
    const created = await controller.newDocument(projectNamed('Next'));

    expect(closed.ok).toBe(true);
    expect(created.ok).toBe(true);
    expect(documentOf(store).revision.name).toBe('Next');
  });
});

describe('one operation at a time (DC9, DC1)', () => {
  const operations: readonly (readonly [
    string,
    (controller: InternalDocumentController, location: string) => Promise<DocumentResult<unknown>>,
  ])[] = [
    ['New', (controller) => controller.newDocument(projectNamed('Other'), { discard: true })],
    ['Open', (controller, location) => controller.open(location, { discard: true })],
    ['Save', (controller) => controller.save()],
    ['Save As', (controller) => controller.saveAs('copy')],
    ['Close', (controller) => controller.close({ discard: true })],
  ];

  it.each(operations)(
    'answers busy for %s while a Save is writing, and runs nothing',
    async (_label, run) => {
      const { store, controller, calls, entry, block } = await openSaved();
      edit(store, 'Edited');
      const release = block();

      const writing = controller.save();
      const before = store.getState();
      const second = await run(controller, entry.location);
      const after = store.getState();
      release();
      const first = await writing;

      expect(failureOf(second)).toEqual({ code: 'busy' });
      expect(after).toBe(before);
      expect(first.ok).toBe(true);
      expect(calls.writes).toHaveLength(1);
      expect(calls.reads).toEqual([]);
      expect(calls.chooses).toEqual([]);
    },
  );

  it.each(operations)('answers busy for %s while an Open is reading', async (_label, run) => {
    const { platform, store, controller, calls, block } = setup();
    const entry = await seedFile(platform, serializeProject(projectNamed('Trip')));
    const release = block();

    const opening = controller.open(entry.location);
    const second = await run(controller, entry.location);
    release();
    const first = await opening;

    expect(failureOf(second)).toEqual({ code: 'busy' });
    expect(first.ok).toBe(true);
    expect(calls.reads).toEqual([entry.location]);
    expect(documentOf(store).revision.name).toBe('Trip');
  });

  it('does not refuse store edits while an operation runs', async () => {
    const { store, controller, block } = await openSaved();
    const release = block();

    const writing = controller.save();
    const answer = store.execute('trim-clip', renaming('Edited meanwhile'));
    release();
    await writing;

    expect(answer.ok).toBe(true);
    expect(documentOf(store).revision.name).toBe('Edited meanwhile');
  });

  it('runs the next operation after one that failed', async () => {
    const { platform, controller } = setup();
    const entry = await seedFile(platform, '{ not json');
    const failed = await controller.open(entry.location);

    const next = await controller.newDocument(projectNamed('Next'));

    expect(failureOf(failed).code).toBe('invalid-file');
    expect(next.ok).toBe(true);
  });

  it('releases the lock when an operation throws, as for a project core refuses to open', async () => {
    const { store, controller } = setup();
    const refusedByCore = { ...projectNamed('Newer'), schemaVersion: 2 };

    await expect(controller.newDocument(refusedByCore)).rejects.toMatchObject({
      name: 'ProjectModelError',
    });
    const next = await controller.newDocument(projectNamed('Next'));

    expect(next.ok).toBe(true);
    expect(documentOf(store).revision.name).toBe('Next');
  });

  it('runs the next operation after one that was refused', async () => {
    const { controller } = setup();
    const refused = await controller.save();

    const next = await controller.newDocument(projectNamed('Next'));

    expect(failureOf(refused).code).toBe('no-document');
    expect(next.ok).toBe(true);
  });

  it('answers every refusal and failure as a typed answer, none as a rejection', async () => {
    const { platform, controller } = setup();
    const gone = await seedFile(platform, '{}');
    platform.memory.files.delete(gone.location);

    const codes: string[] = [];
    for (const answer of [
      await controller.save(),
      await controller.saveAs('x'),
      await controller.close(),
      await controller.open(gone.location),
    ]) {
      codes.push(failureOf(answer).code);
    }

    expect(codes).toEqual(['no-document', 'no-document', 'no-document', 'platform']);
  });
});

describe('the recovery offer, restore, and discard through the copy port (DC1, DC8, DC9, RC3 to RC5)', () => {
  const offer: RecoveryOffer = { file: undefined, modified: 77, restorable: true };
  const copyText = serializeProject(projectNamed('Copy'));

  function withCopy(extra: Partial<RecoveryCopyPort> = {}) {
    return setup({
      port: {
        find: () => Promise.resolve({ ok: true, value: offer }),
        read: () => Promise.resolve({ ok: true, value: copyText }),
        ...extra,
      },
    });
  }

  it('has no offer before the check, and the port’s offer after it', async () => {
    const { controller } = withCopy();

    const before = controller.recovery();
    await controller.checkRecovery();

    expect([before, controller.recovery()]).toEqual([undefined, offer]);
  });

  it('has no offer when the port finds no copy', async () => {
    const { controller } = setup();

    await controller.checkRecovery();

    expect(controller.recovery()).toBeUndefined();
  });

  it('reports a rejecting or failing look as a diagnostic, with no offer and no rejection', async () => {
    const rejecting = withCopy({ find: () => Promise.reject(new Error('boom')) });
    const failing = withCopy({
      find: () => Promise.resolve({ ok: false, failure: { code: 'io-error', message: 'x' } }),
    });

    await rejecting.controller.checkRecovery();
    await failing.controller.checkRecovery();

    for (const { controller, store } of [rejecting, failing]) {
      expect(controller.recovery()).toBeUndefined();
      expect(store.getState().diagnostics).toMatchObject([
        { kind: 'document', code: 'recovery-check-failed' },
      ]);
    }
  });

  it('restores the copy as a dirty document with the offer’s file dropped when that file is unknown, and deletes nothing', async () => {
    const { controller, store, copy } = withCopy();
    await controller.checkRecovery();

    const result = await controller.restore();

    const document = documentOf(store);
    expect(result).toEqual({ ok: true, value: undefined });
    expect([document.dirty, document.file, document.cleanRevision]).toEqual([
      true,
      undefined,
      undefined,
    ]);
    expect(document.history?.present.name).toBe('Copy');
    expect(controller.recovery()).toBeUndefined();
    expect(copy.deletions).toBe(0);
  });

  it('answers a copy core refuses as invalid-file, and a read that fails or rejects as platform, keeping the offer', async () => {
    const invalid = withCopy({ read: () => Promise.resolve({ ok: true, value: '{}' }) });
    const failing = withCopy({
      read: () => Promise.resolve({ ok: false, failure: { code: 'io-error', message: 'x' } }),
    });
    const rejecting = withCopy({ read: () => Promise.reject(new Error('boom')) });
    const codes: string[] = [];

    for (const { controller } of [invalid, failing, rejecting]) {
      await controller.checkRecovery();
      codes.push(failureOf(await controller.restore()).code);
      expect(controller.recovery()).toEqual(offer);
    }

    expect(codes).toEqual(['invalid-file', 'platform', 'platform']);
  });

  it('answers no-recovery for a restore and a discard without an offer, changing nothing', async () => {
    const { controller, store, copy } = setup();

    const codes = [
      failureOf(await controller.restore()),
      failureOf(await controller.discardRecovery()),
    ];

    expect(codes).toEqual([{ code: 'no-recovery' }, { code: 'no-recovery' }]);
    expect([store.getState().document, copy.deletions]).toEqual([undefined, 0]);
  });

  it('answers unsaved-changes for a restore over a dirty document unless told to discard, deleting nothing either way', async () => {
    const { controller, store, copy } = setup({
      port: {
        find: () => Promise.resolve({ ok: true, value: offer }),
        read: () => Promise.resolve({ ok: true, value: copyText }),
      },
    });
    await controller.newDocument(projectNamed('Open'));
    edit(store, 'Work');
    await controller.checkRecovery();

    const refusal = failureOf(await controller.restore());
    const replaced = await controller.restore({ discard: true });

    expect(refusal).toEqual({ code: 'unsaved-changes' });
    expect(replaced.ok).toBe(true);
    expect(documentOf(store).history?.present.name).toBe('Copy');
    expect(copy.deletions).toBe(0);
  });

  it('deletes the copy once for a discard, and clears the offer', async () => {
    const { controller, copy } = withCopy();
    await controller.checkRecovery();

    const result = await controller.discardRecovery();

    expect(result).toEqual({ ok: true, value: undefined });
    expect(controller.recovery()).toBeUndefined();
    expect(copy.deletions).toBe(1);
  });

  it('answers a failed or rejecting deletion of a discard as platform, with a diagnostic, keeping the offer', async () => {
    const failing = setup({
      port: { find: () => Promise.resolve({ ok: true, value: offer }) },
      copyDelete: () => Promise.resolve({ code: 'io-error', message: 'x' }),
    });
    const rejecting = setup({
      port: { find: () => Promise.resolve({ ok: true, value: offer }) },
      copyDelete: () => Promise.reject(new Error('boom')),
    });

    for (const { controller, store } of [failing, rejecting]) {
      await controller.checkRecovery();
      expect(failureOf(await controller.discardRecovery()).code).toBe('platform');
      expect(controller.recovery()).toEqual(offer);
      expect(store.getState().diagnostics).toMatchObject([{ code: 'recovery-copy-delete-failed' }]);
    }
  });

  it('refuses a New and an Open with unsaved-changes while the offer is pending, reading and deleting nothing', async () => {
    const { controller, calls, copy } = withCopy();
    await controller.checkRecovery();

    const refusals = [
      failureOf(await controller.newDocument(projectNamed('Fresh'))),
      failureOf(await controller.open('memory://projects/x.mmproj')),
    ];

    expect(refusals).toEqual([{ code: 'unsaved-changes' }, { code: 'unsaved-changes' }]);
    expect([calls.reads, copy.deletions]).toEqual([[], 0]);
    expect(controller.recovery()).toEqual(offer);
  });

  it('lets a discarding New decline the offer: the copy is deleted once and the offer cleared', async () => {
    const { controller, store, copy } = withCopy();
    await controller.checkRecovery();

    const result = await controller.newDocument(projectNamed('Fresh'), { discard: true });

    expect(result.ok).toBe(true);
    expect(documentOf(store).history?.present.name).toBe('Fresh');
    expect(controller.recovery()).toBeUndefined();
    expect(copy.deletions).toBe(1);
  });

  it('answers busy for a restore while a Save is running', async () => {
    const { controller, store, block } = withCopy();
    await controller.newDocument(projectNamed('Open'));
    edit(store, 'Work');
    await controller.checkRecovery();
    const release = block();
    const saving = controller.save();

    const refused = failureOf(await controller.restore({ discard: true }));
    release();
    await saving;

    expect(refused).toEqual({ code: 'busy' });
  });

  it('writes no autosave without timers: an edit leaves the copy port’s write uncalled', async () => {
    let writes = 0;
    const { controller, store } = setup({
      port: {
        write: () => {
          writes += 1;
          return Promise.resolve(undefined);
        },
      },
    });
    await controller.newDocument(projectNamed('Open'));
    edit(store, 'Work');
    await controller.stopAutosave();
    await Promise.resolve();

    expect(writes).toBe(0);
  });
});

describe('the document’s opened count (Q5.51)', () => {
  const offer: RecoveryOffer = { file: undefined, modified: 77, restorable: true };

  function openedOf(store: Store): number | undefined {
    return store.getState().document?.opened;
  }

  it('counts from 1 and rises at each New, Open, read-only Open, and restore that succeeds', async () => {
    const { platform, store, controller } = setup({
      port: {
        find: () => Promise.resolve({ ok: true, value: offer }),
        read: () => Promise.resolve({ ok: true, value: serializeProject(projectNamed('Copy')) }),
      },
    });
    const editable = await seedFile(platform, serializeProject(projectNamed('Trip')), 'trip');
    const newer = await seedFile(platform, newerText(projectNamed('Newer')), 'newer');
    const seen: (number | undefined)[] = [openedOf(store)];

    await controller.newDocument(projectNamed('New'));
    seen.push(openedOf(store));
    await controller.open(editable.location);
    seen.push(openedOf(store));
    await controller.open(newer.location);
    seen.push(openedOf(store));
    await controller.checkRecovery();
    await controller.restore();
    seen.push(openedOf(store));

    expect(seen).toEqual([undefined, 1, 2, 3, 4]);
  });

  it('is kept by every edit, gesture, undo, redo, Save, and Save As', async () => {
    const { store, controller } = await openSaved();
    const opened = openedOf(store);
    const seen: (number | undefined)[] = [];

    edit(store, 'One');
    seen.push(openedOf(store));
    store.beginGesture();
    store.updateGesture((base) => renaming('Two')(base));
    seen.push(openedOf(store));
    store.commitGesture('trim-clip');
    seen.push(openedOf(store));
    store.undo();
    seen.push(openedOf(store));
    store.redo();
    seen.push(openedOf(store));
    await controller.save();
    seen.push(openedOf(store));
    await controller.saveAs('Copy');
    seen.push(openedOf(store));

    expect(opened).toBe(1);
    expect(seen).toEqual([1, 1, 1, 1, 1, 1, 1]);
  });

  it('is unchanged by a New or Open that is refused or fails, and by a refused restore', async () => {
    const { platform, store, controller } = setup({
      port: {
        find: () => Promise.resolve({ ok: true, value: offer }),
        read: () => Promise.resolve({ ok: true, value: serializeProject(projectNamed('Copy')) }),
      },
    });
    await controller.newDocument(projectNamed('Current'));
    edit(store, 'Edited');
    await controller.checkRecovery();
    const broken = await seedFile(platform, '{ not json', 'broken');
    const fine = await seedFile(platform, serializeProject(projectNamed('Fine')), 'fine');
    const gone = await seedFile(platform, serializeProject(projectNamed('Gone')), 'gone');
    platform.memory.files.delete(gone.location);
    const before = store.getState();

    const codes = [
      failureOf(await controller.newDocument(projectNamed('Other'))).code,
      failureOf(await controller.open(fine.location)).code,
      failureOf(await controller.restore()).code,
      failureOf(await controller.open(broken.location, { discard: true })).code,
      failureOf(await controller.open(gone.location, { discard: true })).code,
    ];

    expect(codes).toEqual([
      'unsaved-changes',
      'unsaved-changes',
      'unsaved-changes',
      'invalid-file',
      'platform',
    ]);
    expect(store.getState()).toBe(before);
    expect(openedOf(store)).toBe(1);
  });

  it('goes with Close and goes on counting at the next document', async () => {
    const { store, controller } = setup();
    await controller.newDocument(projectNamed('First'));

    await controller.close();
    const closed = openedOf(store);
    await controller.newDocument(projectNamed('Second'));

    expect([closed, openedOf(store)]).toEqual([undefined, 2]);
  });
});
