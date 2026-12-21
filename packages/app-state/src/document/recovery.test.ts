import { describe, expect, it } from 'vitest';

import { asAssetId, asClipId, serializeProject } from '@moviemaker/core';
import type { CommandResult, PhotoAsset, Project, ReadOnlyReason } from '@moviemaker/core';
import type {
  AppPaths,
  PlatformFailure,
  PlatformResult,
  ProjectEntry,
  StoreWriter,
} from '@moviemaker/platform';
import { createFakePlatform } from '@moviemaker/platform/testing';
import type { FakePlatform } from '@moviemaker/platform/testing';

import type { AppState } from '../store/state';
import { createAppStateStore } from '../store/store';
import type { InternalAppStateStore } from '../store/store';
import { AUTOSAVE_AFTER_ENTRY_MS, AUTOSAVE_INTERVAL_MS } from './autosave';
import type { SessionTimers } from './autosave';
import { createDocumentController } from './controller';
import type {
  DocumentFailure,
  DocumentResult,
  InternalDocumentController,
  RecoveryCopyPort,
} from './controller';
import { RECOVERY_COPY_NAME, RECOVERY_RECORD_NAME, createRecoveryCopy } from './recovery';

const S = 1_000_000;

interface Profile {
  readonly tag: string;
}

type Store = InternalAppStateStore<Profile>;

const NEWER: ReadOnlyReason = {
  code: 'newer-schema-version',
  fileVersion: 2,
  supportedVersion: 1,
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
    id: 'project-recovery-tests',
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

function newerText(project: Project): string {
  return serializeProject(project).replace('"schemaVersion": 1', '"schemaVersion": 2');
}

function renaming(name: string): (project: Project) => CommandResult {
  return (project) => ({ ok: true, project: { ...project, name }, notices: [], created: [] });
}

function edit(store: Store, name: string): void {
  expect(store.execute('trim-clip', renaming(name)).ok).toBe(true);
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

async function settle(): Promise<void> {
  for (let turn = 0; turn < 40; turn += 1) await Promise.resolve();
}

interface FakeTimers extends SessionTimers {
  advance(ms: number): Promise<void>;
}

function createFakeTimers(now: () => number): FakeTimers {
  let elapsed = 0;
  let nextId = 1;
  const timers = new Map<number, { readonly due: number; readonly callback: () => void }>();

  return {
    now,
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
        elapsed = timer.due;
        timer.callback();
        await settle();
      }
      elapsed = target;
      await settle();
    },
  };
}

interface WriterRecord {
  readonly name: string;
  closes: number;
  closedOk: boolean;
  aborts: number;
}

interface Faults {
  create?: PlatformFailure;
  list?: PlatformFailure;
  delete?: PlatformFailure;
  close?: PlatformFailure;
  throwOnWrite?: boolean;
  /** The next writer's close waits until `release`. */
  gateClose?: Promise<void>;
  /** The next deletion of this name answers io-error. */
  failDeleteOf?: string;
  /** The next create of this name answers no-space. */
  failCreateOf?: string;
  /** The next create of this name never answers: the app is gone. */
  hangCreateOf?: string;
  /** The writer of the next create of this name waits in close until `gate`. */
  gateCloseOf?: { readonly name: string; readonly gate: Promise<void> };
}

interface SpiedPaths {
  readonly appPaths: AppPaths;
  readonly writers: WriterRecord[];
  readonly faults: Faults;
  /** Writers that were neither closed ok nor aborted. */
  readonly left: () => string[];
}

function spyOnAppPaths(inner: AppPaths): SpiedPaths {
  const writers: WriterRecord[] = [];
  const faults: Faults = {};

  function take<K extends keyof Faults>(key: K): Faults[K] {
    const fault = faults[key];
    faults[key] = undefined;
    return fault;
  }

  function fail<T>(failure: PlatformFailure): PlatformResult<T> {
    return { ok: false, failure };
  }

  const appPaths: AppPaths = {
    store(area) {
      const real = inner.store(area);
      return {
        location: (name) => real.location(name),
        async list() {
          const failure = take('list');
          return failure === undefined ? real.list() : fail(failure);
        },
        async delete(name) {
          const failure = take('delete');
          if (faults.failDeleteOf === name) {
            faults.failDeleteOf = undefined;
            return fail({ code: 'io-error', message: 'stuck' });
          }
          return failure === undefined ? real.delete(name) : fail(failure);
        },
        async create(name) {
          const failure = take('create');
          if (failure !== undefined) return fail(failure);
          if (faults.failCreateOf === name) {
            faults.failCreateOf = undefined;
            return fail({ code: 'no-space', message: 'full' });
          }
          if (faults.hangCreateOf === name) {
            faults.hangCreateOf = undefined;
            return new Promise<never>(() => undefined);
          }
          const created = await real.create(name);
          if (!created.ok) return created;
          const record: WriterRecord = { name, closes: 0, closedOk: false, aborts: 0 };
          writers.push(record);
          const writer = created.value;
          let gate = take('gateClose');
          if (faults.gateCloseOf?.name === name) {
            gate = faults.gateCloseOf.gate;
            faults.gateCloseOf = undefined;
          }
          const spied: StoreWriter = {
            write(position, data) {
              if (take('throwOnWrite') === true) return Promise.reject(new Error('boom'));
              return writer.write(position, data);
            },
            async close() {
              record.closes += 1;
              if (gate !== undefined) await gate;
              const closeFailure = take('close');
              if (closeFailure !== undefined) return fail(closeFailure);
              const closed = await writer.close();
              record.closedOk = closed.ok;
              return closed;
            },
            async abort() {
              record.aborts += 1;
              await writer.abort();
            },
          };
          return { ok: true, value: spied };
        },
      };
    },
  };
  return {
    appPaths,
    writers,
    faults,
    left: () =>
      writers.filter((writer) => !writer.closedOk && writer.aborts === 0).map((w) => w.name),
  };
}

interface World {
  readonly clock: { value: number };
  readonly platform: FakePlatform;
  readonly spied: SpiedPaths;
}

function createWorld(): World {
  const clock = { value: 1_000 };
  const platform = createFakePlatform({ now: () => clock.value });
  return { clock, platform, spied: spyOnAppPaths(platform.appPaths) };
}

interface App {
  readonly world: World;
  readonly store: Store;
  readonly controller: InternalDocumentController;
  readonly timers: FakeTimers;
}

/** An app start-up over the world's storage: new store, controller, and timers, as after a crash. */
function startApp(world: World): App {
  const timers = createFakeTimers(() => world.clock.value);
  const store = createAppStateStore<Profile>();
  const controller = createDocumentController({
    store,
    projectFiles: world.platform.projectFiles,
    recoveryCopy: createRecoveryCopy({
      appPaths: world.spied.appPaths,
      access: world.platform.mediaAccess,
    }),
    timers,
  });
  return { world, store, controller, timers };
}

async function seedFile(
  platform: FakePlatform,
  text: string,
  name = 'trip',
): Promise<ProjectEntry> {
  const chosen = must(await platform.projectFiles.chooseToSave(name));
  return must(await platform.projectFiles.write(chosen.location, text));
}

/** An app with a saved file opened and edited once, autosaved (the copy and its record exist). */
async function appWithCopy(
  name = 'Trip',
): Promise<App & { readonly entry: ProjectEntry; readonly saved: Project }> {
  const world = createWorld();
  const saved = projectNamed(name);
  const entry = await seedFile(world.platform, serializeProject(saved));
  const app = startApp(world);
  valueOf(await app.controller.open(entry.location));
  edit(app.store, 'Edited');
  world.clock.value = 9_000;
  await app.timers.advance(AUTOSAVE_AFTER_ENTRY_MS);
  return { ...app, entry, saved };
}

function textOf(platform: FakePlatform, area: 'recovery', name: string): string | undefined {
  const file = platform.memory.files.get(platform.appPaths.store(area).location(name));
  return file === undefined ? undefined : new TextDecoder().decode(file.bytes);
}

async function namesInRecovery(platform: FakePlatform): Promise<string[]> {
  const listed = must(await platform.appPaths.store('recovery').list());
  return listed.map((stored) => stored.name).sort();
}

function copyText(platform: FakePlatform): string | undefined {
  return textOf(platform, 'recovery', RECOVERY_COPY_NAME);
}

function textAt(platform: FakePlatform, location: string): string {
  const file = platform.memory.files.get(location);
  if (file === undefined) throw new Error(`no file at ${location}`);
  return new TextDecoder().decode(file.bytes);
}

function presentOf(store: Store): Project {
  const history = store.getState().document?.history;
  if (history === undefined) throw new Error('expected an editable document');
  return history.present;
}

function diagnosticCodes(state: AppState<Profile>): string[] {
  return state.diagnostics.map((diagnostic) => diagnostic.code);
}

const COPY_BOTH = [RECOVERY_COPY_NAME, RECOVERY_RECORD_NAME].sort();

const tripEntry: ProjectEntry = {
  location: 'memory:projects/trip.mmproj',
  name: 'trip.mmproj',
  modified: 42,
};

function unit() {
  const world = createWorld();
  const copy = createRecoveryCopy({
    appPaths: world.spied.appPaths,
    access: world.platform.mediaAccess,
  });
  return { world, copy, platform: world.platform };
}

function foundOf<T>(result: PlatformResult<T>): T {
  return must(result);
}

describe('the recovery copy: write (RC1, RC7, WL1)', () => {
  it('writes the copy and its record under their own names, one of each, in the recovery area', async () => {
    const { copy, platform } = unit();
    const text = serializeProject(projectNamed('Trip'));

    const failure = await copy.write(text, tripEntry);

    expect(failure).toBeUndefined();
    expect(await namesInRecovery(platform)).toEqual(COPY_BOTH);
    expect(copyText(platform)).toBe(text);
  });

  it('replaces the earlier copy and record: still one of each', async () => {
    const { copy, platform } = unit();
    await copy.write(serializeProject(projectNamed('First')), tripEntry);

    await copy.write(serializeProject(projectNamed('Second')), undefined);

    expect(await namesInRecovery(platform)).toEqual(COPY_BOTH);
    expect(copyText(platform)).toBe(serializeProject(projectNamed('Second')));
    expect(foundOf(await copy.find())).toMatchObject({ file: undefined });
  });

  it('closes every writer it opened after a success', async () => {
    const { copy, world } = unit();

    await copy.write(serializeProject(projectNamed('Trip')), tripEntry);

    expect(world.spied.writers.map((writer) => [writer.closedOk, writer.aborts])).toEqual([
      [true, 0],
      [true, 0],
    ]);
  });

  it('answers a refused write, keeps the previous copy whole, and aborts the writer', async () => {
    const { copy, world, platform } = unit();
    const first = serializeProject(projectNamed('First'));
    await copy.write(first, tripEntry);

    world.platform.memory.refuseNextWrite = 'no-space';
    const failure = await copy.write(serializeProject(projectNamed('Second')), tripEntry);

    expect(failure?.code).toBe('no-space');
    expect(copyText(platform)).toBe(first);
    expect(world.spied.left()).toEqual([]);
    expect(world.spied.writers.at(-1)?.aborts).toBe(1);
  });

  it('answers a failed create without opening a writer, and writes no record', async () => {
    const { copy, world, platform } = unit();
    world.spied.faults.create = { code: 'permission-denied', message: 'no' };

    const failure = await copy.write(serializeProject(projectNamed('Trip')), tripEntry);

    expect(failure?.code).toBe('permission-denied');
    expect(world.spied.writers).toEqual([]);
    expect(await namesInRecovery(platform)).toEqual([]);
  });

  it('aborts the writer when its close fails, and keeps the previous copy', async () => {
    const { copy, world, platform } = unit();
    const first = serializeProject(projectNamed('First'));
    await copy.write(first, tripEntry);

    world.spied.faults.close = { code: 'io-error', message: 'no close' };
    const failure = await copy.write(serializeProject(projectNamed('Second')), tripEntry);

    expect(failure?.code).toBe('io-error');
    expect(copyText(platform)).toBe(first);
    expect(world.spied.left()).toEqual([]);
    expect(world.spied.writers.at(-1)).toMatchObject({ closes: 1, closedOk: false, aborts: 1 });
  });

  it('aborts the writer and answers io-error when the writer throws', async () => {
    const { copy, world } = unit();
    world.spied.faults.throwOnWrite = true;

    const failure = await copy.write(serializeProject(projectNamed('Trip')), tripEntry);

    expect(failure).toEqual({ code: 'io-error', message: 'boom' });
    expect(world.spied.left()).toEqual([]);
  });

  it('writes no record when the copy’s write failed, so a failed first write leaves nothing', async () => {
    const { copy, world, platform } = unit();
    world.platform.memory.refuseNextWrite = 'io-error';

    await copy.write(serializeProject(projectNamed('Trip')), tripEntry);

    expect(await namesInRecovery(platform)).toEqual([]);
    expect(world.spied.left()).toEqual([]);
  });

  it('stops and aborts the writer once the caller says it is cancelled, leaving the earlier copy', async () => {
    const { copy, world, platform } = unit();
    const first = serializeProject(projectNamed('First'));
    await copy.write(first, tripEntry);

    const failure = await copy.write(
      serializeProject(projectNamed('Second')),
      tripEntry,
      () => true,
    );

    expect(failure?.code).toBe('aborted');
    expect(copyText(platform)).toBe(first);
    expect(world.spied.left()).toEqual([]);
  });

  it('runs a deletion after the write in flight, never before it', async () => {
    const { copy, world, platform } = unit();
    let release = (): void => undefined;
    world.spied.faults.gateClose = new Promise<void>((resolve) => {
      release = resolve;
    });

    const writing = copy.write(serializeProject(projectNamed('Trip')), tripEntry);
    const deleting = copy.delete();
    await settle();
    expect(await namesInRecovery(platform)).toEqual([]);
    release();
    await Promise.all([writing, deleting]);

    expect(await namesInRecovery(platform)).toEqual([]);
  });
});

describe('the recovery copy: delete (RC5)', () => {
  it('removes the copy and its record', async () => {
    const { copy, platform } = unit();
    await copy.write(serializeProject(projectNamed('Trip')), tripEntry);

    const failure = await copy.delete();

    expect(failure).toBeUndefined();
    expect(await namesInRecovery(platform)).toEqual([]);
  });

  it('is not a failure when there is nothing to delete', async () => {
    const { copy } = unit();

    expect(await copy.delete()).toBeUndefined();
  });

  it('answers the failure of the copy’s deletion, and still removes the record', async () => {
    const { copy, world, platform } = unit();
    await copy.write(serializeProject(projectNamed('Trip')), tripEntry);

    world.spied.faults.delete = { code: 'io-error', message: 'stuck' };
    const failure = await copy.delete();

    expect(failure?.code).toBe('io-error');
    expect(await namesInRecovery(platform)).toEqual([RECOVERY_COPY_NAME]);
  });
});

describe('the recovery copy: find (RC2, RC3, Q5.26)', () => {
  it('finds nothing in an empty area', async () => {
    const { copy } = unit();

    expect(foundOf(await copy.find())).toBeUndefined();
  });

  it('offers the copy with its record’s file, the copy’s time, and restorable', async () => {
    const { copy, world } = unit();
    world.clock.value = 7_777;
    await copy.write(serializeProject(projectNamed('Trip')), tripEntry);

    expect(foundOf(await copy.find())).toEqual({
      file: tripEntry,
      modified: 7_777,
      restorable: true,
    });
  });

  it('says nothing about read-only for an editable copy: the key is absent', async () => {
    const { copy } = unit();
    await copy.write(serializeProject(projectNamed('Trip')), tripEntry);

    const offer = foundOf(await copy.find());

    expect(offer !== undefined && 'readOnly' in offer).toBe(false);
  });

  it('offers a copy of a newer schema as restorable, with the reason core gives', async () => {
    const { copy } = unit();
    await copy.write(newerText(projectNamed('Newer')), tripEntry);

    expect(foundOf(await copy.find())).toMatchObject({ restorable: true, readOnly: NEWER });
  });

  it.each([
    ['text that is no JSON', 'not json at all'],
    ['text core refuses', '{"schemaVersion":1}'],
  ])('offers %s for discarding only: not restorable, no reason', async (_label, text) => {
    const { copy, world } = unit();
    await copy.write(text, tripEntry);

    const offer = foundOf(await copy.find());

    expect(offer).toMatchObject({ file: tripEntry, restorable: false });
    expect(offer !== undefined && 'readOnly' in offer).toBe(false);
    expect(world.spied.left()).toEqual([]);
  });

  it('offers a copy that is not valid UTF-8 as not restorable', async () => {
    const { copy, world, platform } = unit();
    await copy.write(serializeProject(projectNamed('Trip')), tripEntry);
    const location = platform.appPaths.store('recovery').location(RECOVERY_COPY_NAME);
    const file = world.platform.memory.files.get(location);
    if (file !== undefined) file.bytes = new Uint8Array([0xff, 0xfe, 0xfd]);

    expect(foundOf(await copy.find())).toMatchObject({ restorable: false });
  });

  it('offers a copy with no record with no file', async () => {
    const { copy, platform } = unit();
    await copy.write(serializeProject(projectNamed('Trip')), tripEntry);
    await platform.appPaths.store('recovery').delete(RECOVERY_RECORD_NAME);

    expect(foundOf(await copy.find())).toMatchObject({ file: undefined, restorable: true });
  });

  it('offers nothing for a record alone', async () => {
    const { copy, platform } = unit();
    await copy.write(serializeProject(projectNamed('Trip')), tripEntry);
    await platform.appPaths.store('recovery').delete(RECOVERY_COPY_NAME);

    expect(foundOf(await copy.find())).toBeUndefined();
  });

  it.each([
    ['text that is no JSON', 'oops'],
    ['JSON that is not an object', '7'],
    ['an object of another version', '{"version":2,"file":null}'],
    ['a file that is not an object', '{"version":1,"file":"x"}'],
    ['a file without a location', '{"version":1,"file":{"name":"a","modified":1}}'],
    ['a file without a name', '{"version":1,"file":{"location":"a","modified":1}}'],
    [
      'a file whose time is no number',
      '{"version":1,"file":{"location":"a","name":"a","modified":"1"}}',
    ],
  ])('offers a copy whose record is %s with no file', async (_label, record) => {
    const { copy, platform } = unit();
    await copy.write(serializeProject(projectNamed('Trip')), tripEntry);
    const location = platform.appPaths.store('recovery').location(RECOVERY_RECORD_NAME);
    const file = platform.memory.files.get(location);
    if (file !== undefined) file.bytes = new TextEncoder().encode(record);

    expect(foundOf(await copy.find())).toMatchObject({ file: undefined, restorable: true });
  });

  it('answers the platform’s failure when the area cannot be listed', async () => {
    const { copy, world } = unit();
    world.spied.faults.list = { code: 'io-error', message: 'no list' };

    const found = await copy.find();

    expect(found).toEqual({ ok: false, failure: { code: 'io-error', message: 'no list' } });
  });

  it('reads the copy back as its text, and answers not-found without one', async () => {
    const { copy } = unit();
    const missing = await copy.read();
    const text = serializeProject(projectNamed('Trip'));
    await copy.write(text, tripEntry);

    expect(missing.ok ? undefined : missing.failure.code).toBe('not-found');
    expect(foundOf(await copy.read())).toBe(text);
  });
});

/** The app after a crash: a new start-up over the same storage, with its recovery check done. */
async function restart(world: World): Promise<App> {
  const app = startApp(world);
  await app.controller.checkRecovery();
  return app;
}

/** A copy and record written without any controller, as an earlier run left them. */
async function seedCopy(world: World, text: string, file: ProjectEntry | undefined): Promise<void> {
  const copy = createRecoveryCopy({
    appPaths: world.spied.appPaths,
    access: world.platform.mediaAccess,
  });
  expect(await copy.write(text, file)).toBeUndefined();
}

describe('the offer at start-up (RC2, RC3, RC6, AS8)', () => {
  it('is undefined before the check and, with no copy, after it', async () => {
    const world = createWorld();
    const app = startApp(world);

    const before = app.controller.recovery();
    await app.controller.checkRecovery();

    expect([before, app.controller.recovery()]).toEqual([undefined, undefined]);
  });

  it('offers the copy an autosave left, newer than the saved file, with no document open', async () => {
    const crashed = await appWithCopy();

    const app = await restart(crashed.world);

    expect(app.controller.recovery()).toEqual({
      file: crashed.entry,
      modified: 9_000,
      restorable: true,
    });
    expect(app.store.getState().document).toBeUndefined();
  });

  it('offers the copy of a document never saved with no file', async () => {
    const world = createWorld();
    const first = startApp(world);
    await first.controller.newDocument(projectNamed('Draft'));
    edit(first.store, 'Edited');
    await first.timers.advance(AUTOSAVE_AFTER_ENTRY_MS);

    const app = await restart(world);

    expect(app.controller.recovery()).toMatchObject({ file: undefined, restorable: true });
  });

  it('leaves the saved file as it was: autosave writes only the copy', async () => {
    const crashed = await appWithCopy();

    expect(textAt(crashed.world.platform, crashed.entry.location)).toBe(
      serializeProject(crashed.saved),
    );
    expect(await namesInRecovery(crashed.world.platform)).toEqual(COPY_BOTH);
  });

  it('writes no copy for a clean document, and none for a read-only one, in 120 s', async () => {
    const world = createWorld();
    const newer = await seedFile(world.platform, newerText(projectNamed('Newer')), 'newer');
    const clean = await seedFile(world.platform, serializeProject(projectNamed('Clean')), 'clean');
    const app = startApp(world);

    valueOf(await app.controller.open(clean.location));
    await app.timers.advance(2 * AUTOSAVE_INTERVAL_MS);
    valueOf(await app.controller.open(newer.location));
    app.store.select([asClipId('clip-1')]);
    await app.timers.advance(2 * AUTOSAVE_INTERVAL_MS);

    expect(await namesInRecovery(world.platform)).toEqual([]);
  });

  it('is a document diagnostic, with no offer, when the area cannot be listed', async () => {
    const world = createWorld();
    const app = startApp(world);
    world.spied.faults.list = { code: 'io-error', message: 'no list' };

    await app.controller.checkRecovery();

    expect(app.controller.recovery()).toBeUndefined();
    expect(app.store.getState().diagnostics).toMatchObject([
      { kind: 'document', code: 'recovery-check-failed' },
    ]);
  });

  it('offers the first copy when the crash came during the second autosave (RC7)', async () => {
    const crashed = await appWithCopy();
    edit(crashed.store, 'Second');
    crashed.world.platform.memory.refuseNextWrite = 'io-error';

    await crashed.timers.advance(AUTOSAVE_AFTER_ENTRY_MS);
    const app = await restart(crashed.world);
    valueOf(await app.controller.restore());

    expect(diagnosticCodes(crashed.store.getState())).toEqual(['autosave-failed']);
    expect(presentOf(app.store).name).toBe('Edited');
    expect(crashed.world.spied.left()).toEqual([]);
  });
});

describe('restore (RC4)', () => {
  it('opens the copy as a dirty document whose file is the record’s, and clears the offer', async () => {
    const crashed = await appWithCopy();
    const app = await restart(crashed.world);

    const result = await app.controller.restore();

    const document = app.store.getState().document;
    expect(result).toEqual({ ok: true, value: undefined });
    expect(document?.dirty).toBe(true);
    expect(document?.cleanRevision).toBeUndefined();
    expect(document?.file).toEqual(crashed.entry);
    expect(serializeProject(presentOf(app.store))).toBe(copyText(crashed.world.platform));
    expect(app.controller.recovery()).toBeUndefined();
  });

  it('keeps the copy and its record, and the saved file as it was', async () => {
    const crashed = await appWithCopy();
    const app = await restart(crashed.world);

    valueOf(await app.controller.restore());

    expect(await namesInRecovery(crashed.world.platform)).toEqual(COPY_BOTH);
    expect(textAt(crashed.world.platform, crashed.entry.location)).toBe(
      serializeProject(crashed.saved),
    );
  });

  it('answers no-recovery without an offer', async () => {
    const app = await restart(createWorld());

    expect(failureOf(await app.controller.restore())).toEqual({ code: 'no-recovery' });
  });

  it('answers unsaved-changes over a dirty document, changing nothing, and keeps the offer', async () => {
    const crashed = await appWithCopy();
    const app = startApp(crashed.world);
    await app.controller.newDocument(projectNamed('Other'));
    edit(app.store, 'Work');
    await app.controller.checkRecovery();
    const before = app.store.getState();

    const failure = failureOf(await app.controller.restore());

    expect(failure).toEqual({ code: 'unsaved-changes' });
    expect(app.store.getState()).toBe(before);
    expect(app.controller.recovery()).toBeDefined();
  });

  it('replaces a dirty document when told to discard, and still keeps the copy', async () => {
    const crashed = await appWithCopy();
    const app = startApp(crashed.world);
    await app.controller.newDocument(projectNamed('Other'));
    edit(app.store, 'Work');
    await app.controller.checkRecovery();

    valueOf(await app.controller.restore({ discard: true }));

    expect(presentOf(app.store).name).toBe('Edited');
    expect(await namesInRecovery(crashed.world.platform)).toEqual(COPY_BOTH);
  });

  it('answers invalid-file for a copy core refuses, keeps the offer, and lets it be discarded', async () => {
    const world = createWorld();
    await seedCopy(world, '{"schemaVersion":1}', undefined);
    const app = await restart(world);
    expect(app.controller.recovery()).toMatchObject({ restorable: false });

    const failure = failureOf(await app.controller.restore());
    const discarded = await app.controller.discardRecovery();

    expect(failure.code).toBe('invalid-file');
    expect(discarded).toEqual({ ok: true, value: undefined });
    expect(await namesInRecovery(world.platform)).toEqual([]);
  });

  it('answers the platform’s failure when the copy is gone by the time of the restore, keeping the offer', async () => {
    const crashed = await appWithCopy();
    const app = await restart(crashed.world);
    await crashed.world.platform.appPaths.store('recovery').delete(RECOVERY_COPY_NAME);

    const failure = failureOf(await app.controller.restore());

    expect(failure).toMatchObject({ code: 'platform', failure: { code: 'not-found' } });
    expect(app.controller.recovery()).toBeDefined();
    expect(app.store.getState().document).toBeUndefined();
  });

  it('opens a restored document that Save writes at the record’s file, then deletes the copy and its record', async () => {
    const crashed = await appWithCopy();
    const app = await restart(crashed.world);
    valueOf(await app.controller.restore());

    const saved = valueOf(await app.controller.save());

    expect(saved.location).toBe(crashed.entry.location);
    expect(textAt(crashed.world.platform, crashed.entry.location)).toBe(
      serializeProject(presentOf(app.store)),
    );
    expect(app.store.getState().document?.dirty).toBe(false);
    expect(await namesInRecovery(crashed.world.platform)).toEqual([]);
    expect(crashed.world.spied.left()).toEqual([]);
  });

  it('keeps the copy when the Save of a restored document fails', async () => {
    const crashed = await appWithCopy();
    const app = await restart(crashed.world);
    valueOf(await app.controller.restore());

    crashed.world.platform.projectFiles.interruptNextWrite();
    const failure = failureOf(await app.controller.save());

    expect(failure.code).toBe('platform');
    expect(await namesInRecovery(crashed.world.platform)).toEqual(COPY_BOTH);
    expect(app.store.getState().document?.dirty).toBe(true);
  });

  it('writes the restored document’s copy again after 5 s, with its file in the record', async () => {
    const crashed = await appWithCopy();
    const app = await restart(crashed.world);
    valueOf(await app.controller.restore());
    crashed.world.clock.value = 20_000;

    await app.timers.advance(AUTOSAVE_AFTER_ENTRY_MS);
    const third = await restart(crashed.world);

    expect(third.controller.recovery()).toEqual({
      file: crashed.entry,
      modified: 20_000,
      restorable: true,
    });
  });
});

describe('a restore onto a file that is gone, newer, or unreadable (RC8, Q5.24 (b))', () => {
  async function restoreWith(
    rewrite: (crashed: Awaited<ReturnType<typeof appWithCopy>>) => Promise<void> | void,
  ) {
    const crashed = await appWithCopy();
    const app = await restart(crashed.world);
    await rewrite(crashed);
    valueOf(await app.controller.restore());
    return { crashed, app };
  }

  it('leaves file undefined for a record whose file no longer exists, so Save is Save As', async () => {
    const { crashed, app } = await restoreWith((c) => {
      c.world.platform.memory.files.delete(c.entry.location);
    });

    const saved = valueOf(await app.controller.save());

    expect(app.store.getState().document?.dirty).toBe(false);
    expect(saved.location).not.toBe(crashed.entry.location);
    expect(textAt(crashed.world.platform, saved.location)).toBe(
      serializeProject(presentOf(app.store)),
    );
  });

  it('leaves file undefined for a file that now opens read-only, and Save never replaces it', async () => {
    const newer = newerText(projectNamed('Newer'));
    const { crashed, app } = await restoreWith(async (c) => {
      await c.world.platform.projectFiles.write(c.entry.location, newer);
    });
    expect(app.store.getState().document?.file).toBeUndefined();

    const saved = valueOf(await app.controller.save());

    expect(saved.location).not.toBe(crashed.entry.location);
    expect(textAt(crashed.world.platform, crashed.entry.location)).toBe(newer);
  });

  it('leaves file undefined for a file core refuses to open', async () => {
    const { app } = await restoreWith(async (c) => {
      await c.world.platform.projectFiles.write(c.entry.location, 'garbage');
    });

    expect(app.store.getState().document?.file).toBeUndefined();
  });

  it('keeps the file when it still opens as an editable project, changed or not', async () => {
    const { crashed, app } = await restoreWith(async (c) => {
      await c.world.platform.projectFiles.write(
        c.entry.location,
        serializeProject(projectNamed('Changed elsewhere')),
      );
    });

    expect(app.store.getState().document?.file).toEqual(crashed.entry);
  });

  it('rewrites the record without the file at the next autosave, so a later offer has none', async () => {
    const { crashed, app } = await restoreWith((c) => {
      c.world.platform.memory.files.delete(c.entry.location);
    });

    await app.timers.advance(AUTOSAVE_AFTER_ENTRY_MS);
    const third = await restart(crashed.world);

    expect(third.controller.recovery()).toMatchObject({ file: undefined, restorable: true });
  });
});

describe('a copy of a newer schema (RC3, RC4, RO4, Q5.25 (b), Q5.26 (b))', () => {
  async function newerCopy() {
    const world = createWorld();
    const entry = await seedFile(world.platform, serializeProject(projectNamed('Saved')));
    await seedCopy(world, newerText(projectNamed('From newer app')), entry);
    return { world, entry, app: await restart(world) };
  }

  it('is offered as restorable, with the reason it opens read-only', async () => {
    const { app, entry } = await newerCopy();

    expect(app.controller.recovery()).toMatchObject({
      file: entry,
      restorable: true,
      readOnly: NEWER,
    });
  });

  it('restores read-only with no file, keeping the copy and its record, and clears the offer', async () => {
    const { app, world } = await newerCopy();

    valueOf(await app.controller.restore());

    const document = app.store.getState().document;
    expect(document).toMatchObject({ history: undefined, readOnly: NEWER, file: undefined });
    expect(document?.dirty).toBe(false);
    expect(document?.revision.name).toBe('From newer app');
    expect(app.controller.recovery()).toBeUndefined();
    expect(await namesInRecovery(world.platform)).toEqual(COPY_BOTH);
  });

  it('is never replaced from that document: no autosave, and Save is refused', async () => {
    const { app, world } = await newerCopy();
    const before = copyText(world.platform);
    valueOf(await app.controller.restore());

    app.store.select([asClipId('clip-1')]);
    await app.timers.advance(3 * AUTOSAVE_INTERVAL_MS);
    const saving = failureOf(await app.controller.save());

    expect(copyText(world.platform)).toBe(before);
    expect(saving).toEqual({ code: 'read-only', reason: NEWER });
    expect(world.spied.writers).toHaveLength(2);
  });

  it('is offered again at the next start-up, as it was kept', async () => {
    const { app, world } = await newerCopy();
    valueOf(await app.controller.restore());

    const next = await restart(world);

    expect(next.controller.recovery()).toMatchObject({ readOnly: NEWER });
  });
});

describe('discarding the offer (RC5)', () => {
  it('deletes the copy and its record, clears the offer, and a later start offers nothing', async () => {
    const crashed = await appWithCopy();
    const app = await restart(crashed.world);

    const result = await app.controller.discardRecovery();
    const next = await restart(crashed.world);

    expect(result).toEqual({ ok: true, value: undefined });
    expect(app.controller.recovery()).toBeUndefined();
    expect(await namesInRecovery(crashed.world.platform)).toEqual([]);
    expect(next.controller.recovery()).toBeUndefined();
  });

  it('answers no-recovery without an offer', async () => {
    const app = await restart(createWorld());

    expect(failureOf(await app.controller.discardRecovery())).toEqual({ code: 'no-recovery' });
  });

  it('answers the platform’s failure and keeps the offer when the copy cannot be deleted', async () => {
    const crashed = await appWithCopy();
    const app = await restart(crashed.world);
    crashed.world.spied.faults.delete = { code: 'io-error', message: 'stuck' };

    const failure = failureOf(await app.controller.discardRecovery());

    expect(failure).toMatchObject({ code: 'platform', failure: { code: 'io-error' } });
    expect(app.controller.recovery()).toBeDefined();
    expect(diagnosticCodes(app.store.getState())).toEqual(['recovery-copy-delete-failed']);
  });

  it('answers busy while a restore is running', async () => {
    const crashed = await appWithCopy();
    const app = await restart(crashed.world);

    const [restoring, discarding] = await Promise.all([
      app.controller.restore(),
      app.controller.discardRecovery(),
    ]);

    expect(restoring.ok).toBe(true);
    expect(failureOf(discarding)).toEqual({ code: 'busy' });
  });
});

describe('a pending offer (Q5.23 (c), DC8)', () => {
  it('refuses a New with unsaved-changes, changing nothing and keeping the copy', async () => {
    const crashed = await appWithCopy();
    const app = await restart(crashed.world);

    const failure = failureOf(await app.controller.newDocument(projectNamed('Fresh')));

    expect(failure).toEqual({ code: 'unsaved-changes' });
    expect(app.store.getState().document).toBeUndefined();
    expect(app.controller.recovery()).toBeDefined();
    expect(await namesInRecovery(crashed.world.platform)).toEqual(COPY_BOTH);
  });

  it('refuses an Open with unsaved-changes, even for a clean document', async () => {
    const crashed = await appWithCopy();
    const app = await restart(crashed.world);

    const failure = failureOf(await app.controller.open(crashed.entry.location));

    expect(failure).toEqual({ code: 'unsaved-changes' });
    expect(app.store.getState().document).toBeUndefined();
    expect(await namesInRecovery(crashed.world.platform)).toEqual(COPY_BOTH);
  });

  it('lets a discarding New through, deleting the copy and its record and clearing the offer', async () => {
    const crashed = await appWithCopy();
    const app = await restart(crashed.world);

    valueOf(await app.controller.newDocument(projectNamed('Fresh'), { discard: true }));

    expect(app.store.getState().document?.dirty).toBe(false);
    expect(app.controller.recovery()).toBeUndefined();
    expect(await namesInRecovery(crashed.world.platform)).toEqual([]);
  });

  it('lets a discarding Open through, deleting the copy and its record and clearing the offer', async () => {
    const crashed = await appWithCopy();
    const app = await restart(crashed.world);

    valueOf(await app.controller.open(crashed.entry.location, { discard: true }));

    expect(app.store.getState().document?.file).toEqual(crashed.entry);
    expect(app.controller.recovery()).toBeUndefined();
    expect(await namesInRecovery(crashed.world.platform)).toEqual([]);
  });

  it('keeps the copy and the offer when a discarding Open fails to parse the file', async () => {
    const crashed = await appWithCopy();
    const app = await restart(crashed.world);
    await crashed.world.platform.projectFiles.write(crashed.entry.location, 'garbage');

    const failure = failureOf(await app.controller.open(crashed.entry.location, { discard: true }));

    expect(failure.code).toBe('invalid-file');
    expect(app.controller.recovery()).toBeDefined();
    expect(await namesInRecovery(crashed.world.platform)).toEqual(COPY_BOTH);
  });
});

describe('the copy goes with the changes (RC5)', () => {
  it('is deleted, with its record, after a successful Save', async () => {
    const crashed = await appWithCopy();

    valueOf(await crashed.controller.save());
    const next = await restart(crashed.world);

    expect(await namesInRecovery(crashed.world.platform)).toEqual([]);
    expect(next.controller.recovery()).toBeUndefined();
    expect(crashed.world.spied.left()).toEqual([]);
  });

  it('is deleted after a successful Save As', async () => {
    const crashed = await appWithCopy();

    valueOf(await crashed.controller.saveAs('copy'));

    expect(await namesInRecovery(crashed.world.platform)).toEqual([]);
  });

  it('is kept after a Save that fails', async () => {
    const crashed = await appWithCopy();

    crashed.world.platform.projectFiles.interruptNextWrite();
    failureOf(await crashed.controller.save());

    expect(await namesInRecovery(crashed.world.platform)).toEqual(COPY_BOTH);
  });

  it.each([
    [
      'a discarding New',
      (app: App) => app.controller.newDocument(projectNamed('Other'), { discard: true }),
    ],
    [
      'a discarding Open',
      (app: App, location: string) => app.controller.open(location, { discard: true }),
    ],
    ['a discarding Close', (app: App) => app.controller.close({ discard: true })],
  ])('is deleted, with its record, by %s', async (_label, run) => {
    const crashed = await appWithCopy();

    valueOf(await run(crashed, crashed.entry.location));

    expect(await namesInRecovery(crashed.world.platform)).toEqual([]);
  });

  it('is deleted after the write in flight when a Save comes during it, never resurrected', async () => {
    const world = createWorld();
    const entry = await seedFile(world.platform, serializeProject(projectNamed('Trip')));
    const app = startApp(world);
    valueOf(await app.controller.open(entry.location));
    edit(app.store, 'Edited');
    let release = (): void => undefined;
    world.spied.faults.gateClose = new Promise<void>((resolve) => {
      release = resolve;
    });
    await app.timers.advance(AUTOSAVE_AFTER_ENTRY_MS);

    const saving = app.controller.save();
    await settle();
    release();
    valueOf(await saving);
    await settle();

    expect(await namesInRecovery(world.platform)).toEqual([]);
  });
});

describe('a document that is clean again (RC9)', () => {
  it('has no copy and no record after an undo back to the saved revision, and no offer later', async () => {
    const crashed = await appWithCopy();
    expect(await namesInRecovery(crashed.world.platform)).toEqual(COPY_BOTH);

    crashed.store.undo();
    await settle();
    const next = await restart(crashed.world);

    expect(await namesInRecovery(crashed.world.platform)).toEqual([]);
    expect(next.controller.recovery()).toBeUndefined();
  });

  it('writes the copy again for the redo that makes the document dirty again', async () => {
    const crashed = await appWithCopy();
    crashed.store.undo();
    await settle();

    crashed.store.redo();
    await crashed.timers.advance(AUTOSAVE_AFTER_ENTRY_MS);

    expect(await namesInRecovery(crashed.world.platform)).toEqual(COPY_BOTH);
  });

  it('deletes the copy after the write in flight when the undo comes during it', async () => {
    const world = createWorld();
    const entry = await seedFile(world.platform, serializeProject(projectNamed('Trip')));
    const app = startApp(world);
    valueOf(await app.controller.open(entry.location));
    edit(app.store, 'Edited');
    let release = (): void => undefined;
    world.spied.faults.gateClose = new Promise<void>((resolve) => {
      release = resolve;
    });
    await app.timers.advance(AUTOSAVE_AFTER_ENTRY_MS);

    app.store.undo();
    await settle();
    release();
    await settle();

    expect(await namesInRecovery(world.platform)).toEqual([]);
  });

  it('touches the store of copies not at all when the undo comes before any write', async () => {
    const world = createWorld();
    const entry = await seedFile(world.platform, serializeProject(projectNamed('Trip')));
    const app = startApp(world);
    valueOf(await app.controller.open(entry.location));
    edit(app.store, 'Edited');

    app.store.undo();
    await app.timers.advance(2 * AUTOSAVE_INTERVAL_MS);

    expect(world.spied.writers).toEqual([]);
    expect(await namesInRecovery(world.platform)).toEqual([]);
  });

  it('keeps no copy of a document that is saved, edited, and undone back to the saved state', async () => {
    const crashed = await appWithCopy();
    valueOf(await crashed.controller.save());
    edit(crashed.store, 'Again');
    await crashed.timers.advance(AUTOSAVE_AFTER_ENTRY_MS);
    expect(await namesInRecovery(crashed.world.platform)).toEqual(COPY_BOTH);

    crashed.store.undo();
    await settle();

    expect(await namesInRecovery(crashed.world.platform)).toEqual([]);
  });

  it('reports a failed deletion as a document diagnostic', async () => {
    const crashed = await appWithCopy();
    crashed.world.spied.faults.delete = { code: 'io-error', message: 'stuck' };

    crashed.store.undo();
    await settle();

    expect(diagnosticCodes(crashed.store.getState())).toEqual(['recovery-copy-delete-failed']);
  });
});

describe('every writer is closed or aborted (WL1)', () => {
  it('holds over autosaves that succeed, are refused, and fail to close', async () => {
    const world = createWorld();
    const entry = await seedFile(world.platform, serializeProject(projectNamed('Trip')));
    const app = startApp(world);
    valueOf(await app.controller.open(entry.location));

    edit(app.store, 'One');
    await app.timers.advance(AUTOSAVE_AFTER_ENTRY_MS);
    edit(app.store, 'Two');
    world.platform.memory.refuseNextWrite = 'no-space';
    await app.timers.advance(AUTOSAVE_AFTER_ENTRY_MS);
    edit(app.store, 'Three');
    world.spied.faults.close = { code: 'io-error', message: 'no close' };
    await app.timers.advance(AUTOSAVE_AFTER_ENTRY_MS);
    await app.timers.advance(AUTOSAVE_INTERVAL_MS);

    expect(world.spied.writers.length).toBeGreaterThanOrEqual(6);
    expect(world.spied.left()).toEqual([]);
    expect(world.spied.writers.some((writer) => writer.aborts > 0)).toBe(true);
    expect(copyText(world.platform)).toBe(serializeProject(presentOf(app.store)));
  });

  it('settles the write in flight when autosave is stopped, and writes nothing after', async () => {
    const world = createWorld();
    const entry = await seedFile(world.platform, serializeProject(projectNamed('Trip')));
    const app = startApp(world);
    valueOf(await app.controller.open(entry.location));
    edit(app.store, 'One');
    let release = (): void => undefined;
    world.spied.faults.gateClose = new Promise<void>((resolve) => {
      release = resolve;
    });
    await app.timers.advance(AUTOSAVE_AFTER_ENTRY_MS);

    let stopped = false;
    const stopping = app.controller.stopAutosave().then(() => {
      stopped = true;
    });
    await settle();
    expect(stopped).toBe(false);
    release();
    await stopping;
    const writers = world.spied.writers.length;
    edit(app.store, 'Two');
    await app.timers.advance(2 * AUTOSAVE_INTERVAL_MS);

    expect(world.spied.left()).toEqual([]);
    expect(world.spied.writers).toHaveLength(writers);
  });
});

const otherEntry: ProjectEntry = {
  location: 'memory:projects/other.mmproj',
  name: 'other.mmproj',
  modified: 43,
};

/** A port as after a restart: it knows nothing about the record that is already there. */
function portOver(world: World): RecoveryCopyPort {
  return createRecoveryCopy({ appPaths: world.spied.appPaths, access: world.platform.mediaAccess });
}

const TEXT_A = serializeProject(projectNamed('Copy-A'));
const TEXT_B = serializeProject(projectNamed('Copy-B'));

describe('a copy is never offered with a file it was not made from (RC1, RC3, RC7)', () => {
  it('keeps the link to the file when the crash comes between the copy and the record of the same file', async () => {
    const { copy, world, platform } = unit();
    await copy.write(TEXT_A, tripEntry);
    await copy.write(TEXT_B, tripEntry);
    world.spied.faults.hangCreateOf = RECOVERY_RECORD_NAME;
    void copy.write(serializeProject(projectNamed('Copy-C')), tripEntry);
    await settle();

    expect(copyText(platform)).toContain('Copy-C');
    expect(foundOf(await copy.find())).toMatchObject({ file: tripEntry, restorable: true });
  });

  it('offers the earlier copy with its file when the crash came before the next copy of the same file was written', async () => {
    const { copy, world } = unit();
    await copy.write(TEXT_A, tripEntry);
    world.spied.faults.hangCreateOf = RECOVERY_COPY_NAME;
    void copy.write(TEXT_B, tripEntry);
    await settle();

    expect(foundOf(await copy.find())).toMatchObject({ file: tripEntry });
  });

  it('removes the record first when the earlier one is not known to name the same file: a crash before the copy leaves the copy with no file', async () => {
    const { copy, world, platform } = unit();
    await copy.write(TEXT_A, tripEntry);
    const restarted = portOver(world);
    world.spied.faults.hangCreateOf = RECOVERY_COPY_NAME;
    void restarted.write(TEXT_B, otherEntry);
    await settle();

    expect(await namesInRecovery(platform)).toEqual([RECOVERY_COPY_NAME]);
    expect(copyText(platform)).toBe(TEXT_A);
    expect(foundOf(await restarted.find())).toMatchObject({ file: undefined, restorable: true });
  });

  it('removes the record first even for the same file after a restart, since the record there is not known', async () => {
    const { copy, world, platform } = unit();
    await copy.write(TEXT_A, tripEntry);
    const restarted = portOver(world);
    world.spied.faults.hangCreateOf = RECOVERY_COPY_NAME;
    void restarted.write(TEXT_B, tripEntry);
    await settle();

    expect(await namesInRecovery(platform)).toEqual([RECOVERY_COPY_NAME]);
  });

  it('removes the record first for a copy with no file after a restart, so the earlier file is not offered', async () => {
    const { copy, world } = unit();
    await copy.write(TEXT_A, tripEntry);
    const restarted = portOver(world);
    world.spied.faults.hangCreateOf = RECOVERY_RECORD_NAME;
    void restarted.write(TEXT_B, undefined);
    await settle();

    expect(foundOf(await restarted.find())).toMatchObject({ file: undefined });
  });

  it('leaves the record of a copy with no file alone when the next copy has no file either', async () => {
    const { copy, world, platform } = unit();
    await copy.write(TEXT_A, undefined);
    world.spied.faults.hangCreateOf = RECOVERY_COPY_NAME;
    void copy.write(TEXT_B, undefined);
    await settle();

    expect(await namesInRecovery(platform)).toEqual(COPY_BOTH);
  });

  it.each([
    ['location', { ...tripEntry, location: 'memory:projects/elsewhere.mmproj' }],
    ['name', { ...tripEntry, name: 'renamed.mmproj' }],
    ['time', { ...tripEntry, modified: 43 }],
    ['absence', undefined],
  ])('never leaves the earlier record to a copy of a file of another %s', async (_label, next) => {
    const { copy, world, platform } = unit();
    await copy.write(TEXT_A, tripEntry);
    world.spied.faults.hangCreateOf = RECOVERY_RECORD_NAME;
    void copy.write(TEXT_B, next);
    await settle();

    expect(copyText(platform)).toBe(TEXT_B);
    expect(await namesInRecovery(platform)).toEqual([RECOVERY_COPY_NAME]);
    expect(foundOf(await copy.find())).toMatchObject({ file: undefined, restorable: true });
  });

  it('leaves a copy with no file when no record existed and the crash came between the copy and its record', async () => {
    const { copy, world, platform } = unit();
    world.spied.faults.hangCreateOf = RECOVERY_RECORD_NAME;
    void copy.write(TEXT_A, tripEntry);
    await settle();

    expect(await namesInRecovery(platform)).toEqual([RECOVERY_COPY_NAME]);
    expect(foundOf(await portOver(world).find())).toMatchObject({ file: undefined });
  });

  it('writes nothing, and keeps the earlier copy with its own record, when the earlier record cannot be removed', async () => {
    const { copy, world, platform } = unit();
    await copy.write(TEXT_A, tripEntry);
    const restarted = portOver(world);
    const writers = world.spied.writers.length;
    world.spied.faults.failDeleteOf = RECOVERY_RECORD_NAME;

    const failure = await restarted.write(TEXT_B, otherEntry);

    expect(failure?.code).toBe('io-error');
    expect(world.spied.writers).toHaveLength(writers);
    expect(copyText(platform)).toBe(TEXT_A);
    expect(foundOf(await restarted.find())).toMatchObject({ file: tripEntry });
  });

  it('retries the removal at the next write, and then links its own file', async () => {
    const { copy, world } = unit();
    await copy.write(TEXT_A, tripEntry);
    const restarted = portOver(world);
    world.spied.faults.failDeleteOf = RECOVERY_RECORD_NAME;
    await restarted.write(TEXT_B, otherEntry);

    const failure = await restarted.write(TEXT_B, otherEntry);

    expect(failure).toBeUndefined();
    expect(foundOf(await restarted.find())).toMatchObject({ file: otherEntry });
  });

  it('leaves the new copy with no file when its record cannot be written for lack of space, and links the next one', async () => {
    const { copy, world, platform } = unit();
    await copy.write(TEXT_A, tripEntry);
    const restarted = portOver(world);
    world.spied.faults.failCreateOf = RECOVERY_RECORD_NAME;

    const failure = await restarted.write(TEXT_B, otherEntry);

    expect(failure?.code).toBe('no-space');
    expect(copyText(platform)).toBe(TEXT_B);
    expect(foundOf(await restarted.find())).toMatchObject({ file: undefined });
    expect(await restarted.write(TEXT_B, otherEntry)).toBeUndefined();
    expect(foundOf(await restarted.find())).toMatchObject({ file: otherEntry });
  });

  it('leaves a copy that could not be deleted with no file, and the next write links its own', async () => {
    const { copy, world } = unit();
    await copy.write(TEXT_A, tripEntry);
    world.spied.faults.delete = { code: 'io-error', message: 'stuck' };
    expect((await copy.delete())?.code).toBe('io-error');
    expect(foundOf(await copy.find())).toMatchObject({ file: undefined });

    await copy.write(TEXT_B, otherEntry);

    expect(foundOf(await copy.find())).toMatchObject({ file: otherEntry });
  });
});

interface AfterFailedDeletion extends App {
  readonly entryA: ProjectEntry;
  readonly savedA: string;
}

// A is opened, edited, autosaved, and saved, the deletion of its record failing; then B is a new
// document, edited. Only the record of A's copy is left in the store.
async function newDocumentAfterRecordDeletionFailed(): Promise<AfterFailedDeletion> {
  const world = createWorld();
  const entryA = await seedFile(world.platform, serializeProject(projectNamed('Trip-A')), 'a');
  const app = startApp(world);
  valueOf(await app.controller.open(entryA.location));
  edit(app.store, 'A-edited');
  await app.timers.advance(AUTOSAVE_AFTER_ENTRY_MS);
  world.spied.faults.failDeleteOf = RECOVERY_RECORD_NAME;
  valueOf(await app.controller.save());
  expect(await namesInRecovery(world.platform)).toEqual([RECOVERY_RECORD_NAME]);
  expect(diagnosticCodes(app.store.getState())).toContain('recovery-copy-delete-failed');
  valueOf(await app.controller.newDocument(projectNamed('Doc-B')));
  edit(app.store, 'B-edited');
  return { ...app, entryA, savedA: textAt(world.platform, entryA.location) };
}

async function restoreAndSave(
  world: World,
  after: AfterFailedDeletion,
): Promise<ProjectEntry | undefined> {
  const app = await restart(world);
  expect(app.controller.recovery()).toMatchObject({ file: undefined, restorable: true });
  valueOf(await app.controller.restore());
  const file = app.store.getState().document?.file;
  valueOf(await app.controller.save());
  expect(textAt(world.platform, after.entryA.location)).toBe(after.savedA);
  return file;
}

describe('a restored copy never overwrites the file of an earlier record (RC4)', () => {
  it('after a crash between the copy of a new document and its record, with the earlier record left by a failed deletion', async () => {
    const after = await newDocumentAfterRecordDeletionFailed();
    after.world.spied.faults.hangCreateOf = RECOVERY_RECORD_NAME;

    await after.timers.advance(AUTOSAVE_AFTER_ENTRY_MS);

    expect(copyText(after.world.platform)).toContain('B-edited');
    expect(await restoreAndSave(after.world, after)).toBeUndefined();
  });

  it('after the session is closed while the copy of a new document is being written', async () => {
    const after = await newDocumentAfterRecordDeletionFailed();
    let release = (): void => undefined;
    after.world.spied.faults.gateCloseOf = {
      name: RECOVERY_COPY_NAME,
      gate: new Promise<void>((resolve) => {
        release = resolve;
      }),
    };
    await after.timers.advance(AUTOSAVE_AFTER_ENTRY_MS);

    const stopping = after.controller.stopAutosave();
    release();
    await stopping;

    expect(copyText(after.world.platform)).toContain('B-edited');
    expect(after.world.spied.left()).toEqual([]);
    expect(await restoreAndSave(after.world, after)).toBeUndefined();
  });
});
