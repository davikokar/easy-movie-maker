import { afterEach, describe, expect, it, vi } from 'vitest';

import { asAssetId, asClipId, serializeProject } from '@moviemaker/core';
import type { CommandResult, PhotoAsset, Project } from '@moviemaker/core';
import type { AppPaths, PlatformResult, ProjectEntry, StoreWriter } from '@moviemaker/platform';
import { createFakePlatform } from '@moviemaker/platform/testing';
import type { FakePlatform } from '@moviemaker/platform/testing';

import { AUTOSAVE_AFTER_ENTRY_MS, AUTOSAVE_INTERVAL_MS } from '../document/autosave';
import { RECOVERY_COPY_NAME, RECOVERY_RECORD_NAME } from '../document/recovery';
import { selectGestureActive } from '../store/selectors';
import { startAppSession } from './session';
import type {
  AppSession,
  AppSessionOptions,
  JobWorker,
  SessionTimers,
  StagedSweepResult,
} from './session';

const S = 1_000_000;

interface Profile {
  readonly tag: string;
}

const OK_SWEEP: StagedSweepResult = { ok: true, value: { removed: 0, kept: 0, failed: 0 } };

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
    id: 'project-session-tests',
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

function edit(session: AppSession<Profile>, name: string): void {
  expect(session.store.execute('trim-clip', renaming(name)).ok).toBe(true);
}

function must<T>(result: PlatformResult<T>): T {
  if (!result.ok) throw new Error(`setup failed: ${result.failure.code}`);
  return result.value;
}

function valueOf<T>(
  result:
    { readonly ok: true; readonly value: T } | { readonly ok: false; readonly failure: unknown },
): T {
  if (!result.ok) throw new Error(`expected success, got ${JSON.stringify(result.failure)}`);
  return result.value;
}

function deferred<T>(): { readonly promise: Promise<T>; readonly resolve: (value: T) => void } {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

async function settle(): Promise<void> {
  for (let turn = 0; turn < 40; turn += 1) await Promise.resolve();
}

interface Clock {
  value: number;
}

interface FakeTimers extends SessionTimers {
  /** Runs the timers that fall due within `ms`, in order, moving the clock with them. */
  advance(ms: number): Promise<void>;
  readonly pending: () => number;
}

function createFakeTimers(clock: Clock): FakeTimers {
  let elapsed = 0;
  let nextId = 1;
  const timers = new Map<number, { readonly due: number; readonly callback: () => void }>();

  return {
    now: () => clock.value,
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
        clock.value += timer.due - elapsed;
        elapsed = timer.due;
        timer.callback();
        await settle();
      }
      clock.value += target - elapsed;
      elapsed = target;
      await settle();
    },
    pending: () => timers.size,
  };
}

interface WriterRecord {
  closedOk: boolean;
  aborts: number;
}

interface World {
  readonly clock: Clock;
  readonly platform: FakePlatform;
  /** What the session did to AppPaths, and when the sweep ran. */
  readonly events: string[];
  readonly writers: WriterRecord[];
  /** The next writer's close waits for the returned release. */
  holdNextClose(): () => void;
  /** The paths the session is given: `platform.appPaths`, watched. */
  readonly appPaths: AppPaths;
  jobWorkerStarts: number;
  readonly workers: ScriptedWorker[];
}

function createWorld(): World {
  const clock: Clock = { value: 1_000 };
  const platform = createFakePlatform({ now: () => clock.value });
  const events: string[] = [];
  const writers: WriterRecord[] = [];
  let held: Promise<void> | undefined;

  const appPaths: AppPaths = {
    store(area) {
      events.push(`store:${area}`);
      const real = platform.appPaths.store(area);
      return {
        location: (name) => real.location(name),
        list() {
          events.push(`list:${area}`);
          return real.list();
        },
        delete(name) {
          events.push(`delete:${area}`);
          return real.delete(name);
        },
        async create(name) {
          events.push(`create:${area}`);
          const created = await real.create(name);
          if (!created.ok) return created;
          const record: WriterRecord = { closedOk: false, aborts: 0 };
          writers.push(record);
          const writer = created.value;
          const gate = held;
          held = undefined;
          const watched: StoreWriter = {
            write: (position, data) => writer.write(position, data),
            async close() {
              if (gate !== undefined) await gate;
              const closed = await writer.close();
              record.closedOk = closed.ok;
              return closed;
            },
            async abort() {
              record.aborts += 1;
              await writer.abort();
            },
          };
          return { ok: true, value: watched };
        },
      };
    },
  };

  return {
    clock,
    platform,
    events,
    writers,
    appPaths,
    jobWorkerStarts: 0,
    workers: [],
    holdNextClose() {
      let release = (): void => undefined;
      held = new Promise<void>((resolve) => {
        release = resolve;
      });
      return release;
    },
  };
}

interface ScriptedWorker extends JobWorker {
  /** Every message the session posted, as plain data. */
  readonly posted: Record<string, unknown>[];
  terminated: number;
  emit(type: 'message' | 'error', data?: unknown): void;
}

function startScriptedWorker(world: World): ScriptedWorker {
  world.jobWorkerStarts += 1;
  world.events.push('job-worker:start');
  const listeners = new Map<string, ((event: { data?: unknown }) => void)[]>();
  const worker: ScriptedWorker = {
    posted: [],
    terminated: 0,
    postMessage(message) {
      worker.posted.push(message as Record<string, unknown>);
    },
    addEventListener(type, listener) {
      listeners.set(type, [...(listeners.get(type) ?? []), listener]);
    },
    terminate() {
      worker.terminated += 1;
    },
    emit(type, data) {
      for (const listener of listeners.get(type) ?? []) listener({ data });
    },
  };
  world.workers.push(worker);
  return worker;
}

function optionsOf(
  world: World,
  timers: SessionTimers | undefined,
  overrides: Partial<AppSessionOptions<Profile>> = {},
): AppSessionOptions<Profile> {
  return {
    projectFiles: world.platform.projectFiles,
    appPaths: world.appPaths,
    access: world.platform.mediaAccess,
    assetPlatform: 'windows',
    sweep: () => {
      world.events.push('sweep:start');
      world.events.push('sweep:end');
      return Promise.resolve(OK_SWEEP);
    },
    startJobWorker: () => startScriptedWorker(world),
    capabilities: Promise.resolve({ tag: 'profile' }),
    ...(timers === undefined ? {} : { timers }),
    ...overrides,
  };
}

interface Running {
  readonly session: AppSession<Profile>;
  readonly timers: FakeTimers;
}

async function start(
  world: World,
  overrides: Partial<AppSessionOptions<Profile>> = {},
): Promise<Running> {
  const timers = createFakeTimers(world.clock);
  const session = await startAppSession(optionsOf(world, timers, overrides));
  return { session, timers };
}

async function putFile(
  platform: FakePlatform,
  area: 'recovery',
  name: string,
  text: string,
): Promise<void> {
  const writer = must(await platform.appPaths.store(area).create(name));
  must(await writer.write(0, new TextEncoder().encode(text)));
  must(await writer.close());
}

function textAt(platform: FakePlatform, location: string): string | undefined {
  const file = platform.memory.files.get(location);
  return file === undefined ? undefined : new TextDecoder().decode(file.bytes);
}

function copyText(platform: FakePlatform): string | undefined {
  return textAt(platform, platform.appPaths.store('recovery').location(RECOVERY_COPY_NAME));
}

async function namesInRecovery(platform: FakePlatform): Promise<string[]> {
  const listed = must(await platform.appPaths.store('recovery').list());
  return listed.map((stored) => stored.name).sort();
}

function snapshot(platform: FakePlatform): string {
  return JSON.stringify(
    [...platform.memory.files].map(([location, file]) => [
      location,
      file.modified,
      file.bytes.length,
    ]),
  );
}

function presentOf(session: AppSession<Profile>): Project {
  const history = session.store.getState().document?.history;
  if (history === undefined) throw new Error('expected an editable document');
  return history.present;
}

async function saveTrip(platform: FakePlatform, text: string): Promise<string> {
  const chosen = must(await platform.projectFiles.chooseToSave('trip'));
  must(await platform.projectFiles.write(chosen.location, text));
  return chosen.location;
}

interface Crashed {
  readonly world: World;
  readonly session: AppSession<Profile>;
  readonly location: string;
  readonly entry: ProjectEntry;
  /** `serializeProject(present)` after the edit, which the copy holds. */
  readonly editedText: string;
  readonly clockAtCopy: number;
  readonly timers: FakeTimers;
}

// Steps 1 to 4 of the crash test: a saved file, opened, edited once, and autosaved.
async function editedAndAutosaved(): Promise<Crashed> {
  const world = createWorld();
  const location = await saveTrip(world.platform, serializeProject(projectNamed('Trip')));
  const { session, timers } = await start(world);
  const entry = valueOf(await session.documents.open(location));
  edit(session, 'Edited');
  expect(session.store.getState().document?.dirty).toBe(true);
  await timers.advance(AUTOSAVE_AFTER_ENTRY_MS);
  return {
    world,
    session,
    location,
    entry,
    editedText: serializeProject(presentOf(session)),
    clockAtCopy: world.clock.value,
    timers,
  };
}

describe('start-up order (SU1, SU4)', () => {
  it('runs the sweep before anything touches AppPaths, and nothing does while it is pending', async () => {
    const world = createWorld();
    let release = (): void => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const touchedAtSweep: string[][] = [];

    const starting = start(world, {
      sweep: async () => {
        touchedAtSweep.push([...world.events]);
        world.events.push('sweep:start');
        await gate;
        world.events.push('sweep:end');
        return OK_SWEEP;
      },
    });
    await settle();

    expect(touchedAtSweep).toEqual([[]]);
    expect(world.events).toEqual(['sweep:start']);
    expect(world.jobWorkerStarts).toBe(0);

    release();
    await starting;

    expect(world.jobWorkerStarts).toBe(1);
    expect(world.events).toEqual([
      'sweep:start',
      'sweep:end',
      'job-worker:start',
      'store:recovery',
      'list:recovery',
    ]);
  });

  it('checks for a recovery copy last: a copy the sweep removes is not offered', async () => {
    const { world } = await editedAndAutosaved();

    const { session } = await start(world, {
      sweep: async () => {
        await world.platform.appPaths.store('recovery').delete(RECOVERY_COPY_NAME);
        return OK_SWEEP;
      },
    });

    expect(session.documents.recovery()).toBeUndefined();
  });

  it('resolves with no document open and the offer set', async () => {
    const { world, entry, clockAtCopy } = await editedAndAutosaved();

    const { session } = await start(world);

    expect(session.store.getState().document).toBeUndefined();
    expect(session.documents.recovery()).toEqual({
      file: entry,
      modified: clockAtCopy,
      restorable: true,
    });
  });

  it('offers nothing when the storage holds no copy', async () => {
    const world = createWorld();

    const { session } = await start(world);

    expect(session.documents.recovery()).toBeUndefined();
    expect(session.store.getState().document).toBeUndefined();
  });
});

describe('the sweep’s answer (SU2)', () => {
  const failing: readonly (readonly [string, StagedSweepResult, string])[] = [
    [
      'an io-error failure',
      { ok: false, failure: { code: 'io-error', message: 'disk' } },
      'staged-sweep-failed',
    ],
    [
      'a permission-denied failure',
      { ok: false, failure: { code: 'permission-denied', message: 'denied' } },
      'staged-sweep-failed',
    ],
    [
      'a sweep that left 3 files it could not remove',
      { ok: true, value: { removed: 1, kept: 2, failed: 3 } },
      'staged-files-not-removed',
    ],
  ];

  it.each(failing)('reports %s as a platform diagnostic', async (_label, answer, code) => {
    const world = createWorld();

    const { session } = await start(world, { sweep: () => Promise.resolve(answer) });

    expect(
      session.store.getState().diagnostics.map(({ kind, code: found }) => [kind, found]),
    ).toEqual([['platform', code]]);
  });

  const quiet: readonly (readonly [string, StagedSweepResult])[] = [
    ['unsupported (no Web Locks)', { ok: false, failure: { code: 'unsupported', message: 'x' } }],
    ['nothing to do', { ok: true, value: { removed: 0, kept: 0, failed: 0 } }],
    ['files removed and kept', { ok: true, value: { removed: 4, kept: 2, failed: 0 } }],
  ];

  it.each(quiet)('reports no diagnostic for %s', async (_label, answer) => {
    const world = createWorld();

    const { session } = await start(world, { sweep: () => Promise.resolve(answer) });

    expect(session.store.getState().diagnostics).toEqual([]);
  });

  it('goes on after a failed sweep, so the offer still appears', async () => {
    const { world, entry } = await editedAndAutosaved();

    const { session } = await start(world, {
      sweep: () => Promise.resolve({ ok: false, failure: { code: 'io-error', message: 'disk' } }),
    });

    expect(session.documents.recovery()?.file).toEqual(entry);
    expect(session.store.getState().diagnostics.map(({ code }) => code)).toEqual([
      'staged-sweep-failed',
    ]);
  });

  it('answers a sweep that rejects as a failed sweep and goes on', async () => {
    const world = createWorld();

    const { session } = await start(world, { sweep: () => Promise.reject(new Error('boom')) });

    expect(session.store.getState().diagnostics.map(({ kind, code }) => [kind, code])).toEqual([
      ['platform', 'staged-sweep-failed'],
    ]);
    expect(session.documents.recovery()).toBeUndefined();
  });
});

describe('the capability slice (SU3)', () => {
  it('is set when the profile resolves, with no other state changed in that change', async () => {
    const world = createWorld();
    const profile = deferred<Profile>();
    const { session } = await start(world, { capabilities: profile.promise });
    const changes: [Profile | undefined, Profile | undefined, boolean][] = [];
    session.store.subscribe((state, previous) => {
      changes.push([
        state.capabilities,
        previous.capabilities,
        state.document === previous.document &&
          state.diagnostics === previous.diagnostics &&
          state.notices === previous.notices,
      ]);
    });
    expect(session.store.getState().capabilities).toBeUndefined();

    const composed = { tag: 'composed' };
    profile.resolve(composed);
    await settle();

    expect(changes).toEqual([[composed, undefined, true]]);
  });

  it('does not hold up start-up: a profile that never resolves leaves the slice undefined', async () => {
    const world = createWorld();

    const { session } = await start(world, { capabilities: new Promise<Profile>(() => undefined) });

    expect(session.store.getState().capabilities).toBeUndefined();
  });

  it('has the slice set once start-up resolves when the profile resolved earlier', async () => {
    const world = createWorld();
    const composed = { tag: 'early' };

    const { session } = await start(world, { capabilities: Promise.resolve(composed) });

    expect(session.store.getState().capabilities).toBe(composed);
  });

  it('reports a rejected profile as a platform diagnostic and leaves the slice undefined', async () => {
    const world = createWorld();

    const { session } = await start(world, {
      capabilities: Promise.reject(new Error('probe failed')),
    });
    await settle();

    const state = session.store.getState();
    expect(state.capabilities).toBeUndefined();
    expect(state.diagnostics.map(({ kind, code }) => [kind, code])).toEqual([
      ['platform', 'capability-profile-failed'],
    ]);
  });

  it('gives the app no way to write the slice or the document: the store is its public interface only', async () => {
    const world = createWorld();
    const { session } = await start(world);

    expect(Object.keys(session.store).sort()).toEqual([
      'beginGesture',
      'cancelGesture',
      'commitGesture',
      'dismissDiagnostic',
      'dismissNotice',
      'execute',
      'getState',
      'redo',
      'reportDiagnostic',
      'select',
      'subscribe',
      'undo',
      'updateGesture',
    ]);
    expect('setCapabilities' in session.store).toBe(false);
    expect('setDocument' in session.store).toBe(false);
    expect(Object.keys(session.documents).sort()).toEqual([
      'close',
      'discardRecovery',
      'newDocument',
      'open',
      'recovery',
      'restore',
      'save',
      'saveAs',
    ]);
  });
});

describe('updateCapabilities (RA4, Q5.142)', () => {
  it('replaces the profile in one store change, with no other state changed in that change', async () => {
    const world = createWorld();
    const { session } = await start(world);
    await settle();
    const first = session.store.getState().capabilities;
    const changes: [Profile | undefined, Profile | undefined, boolean][] = [];
    session.store.subscribe((state, previous) => {
      changes.push([
        state.capabilities,
        previous.capabilities,
        state.document === previous.document &&
          state.diagnostics === previous.diagnostics &&
          state.notices === previous.notices,
      ]);
    });

    const refreshed = { tag: 'refreshed' };
    session.updateCapabilities(refreshed);

    expect(first).toEqual({ tag: 'profile' });
    expect(changes).toEqual([[refreshed, first, true]]);
    expect(session.store.getState().capabilities).toBe(refreshed);
  });

  it('sets a profile when none has arrived yet', async () => {
    const world = createWorld();
    const { session } = await start(world, {
      capabilities: new Promise<Profile>(() => undefined),
    });
    expect(session.store.getState().capabilities).toBeUndefined();

    const refreshed = { tag: 'refreshed' };
    session.updateCapabilities(refreshed);

    expect(session.store.getState().capabilities).toBe(refreshed);
  });

  it('is not overwritten by a start-up profile that arrives after it', async () => {
    const world = createWorld();
    const profile = deferred<Profile>();
    const { session } = await start(world, { capabilities: profile.promise });
    const refreshed = { tag: 'refreshed' };

    session.updateCapabilities(refreshed);
    profile.resolve({ tag: 'late start-up' });
    await settle();

    expect(session.store.getState().capabilities).toBe(refreshed);
  });

  it('keeps applying later updates after a start-up profile was passed over', async () => {
    const world = createWorld();
    const profile = deferred<Profile>();
    const { session } = await start(world, { capabilities: profile.promise });
    session.updateCapabilities({ tag: 'first' });
    profile.resolve({ tag: 'late start-up' });
    await settle();

    const second = { tag: 'second' };
    session.updateCapabilities(second);

    expect(session.store.getState().capabilities).toBe(second);
  });

  it('does nothing after close', async () => {
    const world = createWorld();
    const { session } = await start(world);
    await settle();
    const before = session.store.getState();
    let changes = 0;
    session.store.subscribe(() => {
      changes += 1;
    });

    await session.close();
    session.updateCapabilities({ tag: 'after close' });

    expect(changes).toBe(0);
    expect(session.store.getState()).toBe(before);
  });
});

describe('close (SU5, DC11)', () => {
  it('is idempotent: a second call answers the first and changes nothing', async () => {
    const world = createWorld();
    const { session } = await start(world);
    valueOf(await session.documents.newDocument(projectNamed('Trip')));
    expect(session.store.beginGesture()).toEqual({ ok: true });

    const first = session.close();
    const second = session.close();
    await first;
    expect(second).toBe(first);
    // The store keeps working, so a second close that ran again would cancel this gesture.
    expect(session.store.beginGesture()).toEqual({ ok: true });
    await session.close();

    expect(selectGestureActive(session.store.getState())).toBe(true);
  });

  it('resolves when nothing is open', async () => {
    const world = createWorld();
    const { session } = await start(world);

    await expect(session.close()).resolves.toBeUndefined();
  });

  it('cancels an open gesture: the transient revision is lost and no gesture outlives the session', async () => {
    const world = createWorld();
    const { session } = await start(world);
    valueOf(await session.documents.newDocument(projectNamed('Trip')));
    const before = presentOf(session);
    expect(session.store.beginGesture()).toEqual({ ok: true });
    expect(session.store.updateGesture(renaming('Mid-gesture')).ok).toBe(true);
    expect(session.store.getState().document?.revision.name).toBe('Mid-gesture');

    await session.close();

    const state = session.store.getState();
    expect(selectGestureActive(state)).toBe(false);
    expect(state.document?.revision).toBe(before);
    expect(state.document?.dirty).toBe(false);
  });

  it('leaves the last recovery copy as it was when a gesture was open', async () => {
    const { world, session, timers, editedText } = await editedAndAutosaved();
    expect(session.store.beginGesture()).toEqual({ ok: true });
    expect(session.store.updateGesture(renaming('Mid-gesture')).ok).toBe(true);
    await timers.advance(AUTOSAVE_INTERVAL_MS);

    await session.close();
    await timers.advance(AUTOSAVE_INTERVAL_MS);

    expect(copyText(world.platform)).toBe(editedText);
    expect(await namesInRecovery(world.platform)).toEqual(
      [RECOVERY_COPY_NAME, RECOVERY_RECORD_NAME].sort(),
    );
  });

  it('starts no write that was due while a gesture was open, once the session is closed', async () => {
    const world = createWorld();
    const { session, timers } = await start(world);
    valueOf(await session.documents.newDocument(projectNamed('Trip')));
    edit(session, 'Edited');
    expect(session.store.beginGesture()).toEqual({ ok: true });
    await timers.advance(AUTOSAVE_AFTER_ENTRY_MS);
    expect(await namesInRecovery(world.platform)).toEqual([]);

    await session.close();
    await timers.advance(AUTOSAVE_INTERVAL_MS);

    expect(await namesInRecovery(world.platform)).toEqual([]);
    expect(world.writers).toEqual([]);
  });

  it('stops autosave: a dirty document is never written to the copy afterwards, and no timer is left', async () => {
    const world = createWorld();
    const { session, timers } = await start(world);
    valueOf(await session.documents.newDocument(projectNamed('Trip')));
    edit(session, 'Edited');
    expect(timers.pending()).toBeGreaterThan(0);

    await session.close();
    await timers.advance(2 * AUTOSAVE_INTERVAL_MS);

    expect(timers.pending()).toBe(0);
    expect(await namesInRecovery(world.platform)).toEqual([]);
    expect(world.writers).toEqual([]);
  });

  it('waits for the copy’s writer in flight, which ends closed or aborted', async () => {
    const world = createWorld();
    const { session, timers } = await start(world);
    valueOf(await session.documents.newDocument(projectNamed('Trip')));
    edit(session, 'Edited');
    const release = world.holdNextClose();
    await timers.advance(AUTOSAVE_AFTER_ENTRY_MS);
    expect(world.writers).toHaveLength(1);

    let done = false;
    const closing = session.close().then(() => {
      done = true;
    });
    await settle();
    expect(done).toBe(false);

    release();
    await closing;

    expect(world.writers.every((writer) => writer.closedOk || writer.aborts > 0)).toBe(true);
    expect(done).toBe(true);
  });

  it('answers a platform failure aborted to every document operation afterwards, and touches nothing', async () => {
    const { world, entry, clockAtCopy } = await editedAndAutosaved();
    const { session } = await start(world);
    await session.close();
    const before = snapshot(world.platform);
    const eventsBefore = world.events.length;

    const answers = [
      await session.documents.newDocument(projectNamed('Other'), { discard: true }),
      await session.documents.open(entry.location, { discard: true }),
      await session.documents.save(),
      await session.documents.saveAs('other'),
      await session.documents.close({ discard: true }),
      await session.documents.restore({ discard: true }),
      await session.documents.discardRecovery(),
    ];

    expect(answers.map((answer) => (answer.ok ? 'ok' : answer.failure))).toEqual(
      answers.map(() => ({
        code: 'platform',
        failure: { code: 'aborted', message: 'The session is closed' },
      })),
    );
    expect(snapshot(world.platform)).toBe(before);
    expect(world.events.length).toBe(eventsBefore);
    expect(session.store.getState().document).toBeUndefined();
    expect(session.documents.recovery()).toEqual({
      file: entry,
      modified: clockAtCopy,
      restorable: true,
    });
  });

  it('keeps the store working afterwards: edits apply, and nothing more is written to the copy', async () => {
    const world = createWorld();
    const { session, timers } = await start(world);
    valueOf(await session.documents.newDocument(projectNamed('Trip')));
    const changes: number[] = [];
    session.store.subscribe(() => changes.push(1));

    await session.close();
    edit(session, 'After close');
    await timers.advance(2 * AUTOSAVE_INTERVAL_MS);

    expect(session.store.getState().document?.revision.name).toBe('After close');
    expect(session.store.getState().document?.dirty).toBe(true);
    expect(changes).toHaveLength(1);
    expect(await namesInRecovery(world.platform)).toEqual([]);
  });

  it('ignores a profile that resolves after close', async () => {
    const world = createWorld();
    const profile = deferred<Profile>();
    const { session } = await start(world, { capabilities: profile.promise });

    await session.close();
    profile.resolve({ tag: 'late' });
    await settle();

    expect(session.store.getState().capabilities).toBeUndefined();
  });
});

describe('the default timers (DH3) and the dependencies (DH2)', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('uses Date.now, setTimeout, and clearTimeout when no timers are given: a copy is written 5 s after an edit', async () => {
    vi.useFakeTimers();
    const world = createWorld();
    const session = await startAppSession(optionsOf(world, undefined));
    valueOf(await session.documents.newDocument(projectNamed('Trip')));
    edit(session, 'Edited');
    expect(vi.getTimerCount()).toBeGreaterThan(0);

    await vi.advanceTimersByTimeAsync(AUTOSAVE_AFTER_ENTRY_MS - 1);
    expect(await namesInRecovery(world.platform)).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    expect(await namesInRecovery(world.platform)).toEqual(
      [RECOVERY_COPY_NAME, RECOVERY_RECORD_NAME].sort(),
    );

    await session.close();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('reads no window, document, Worker, navigator, or performance while it runs in Node', async () => {
    const names = ['window', 'document', 'Worker', 'navigator', 'performance'];
    const reads: string[] = [];
    const saved = new Map<string, PropertyDescriptor | undefined>();
    for (const name of names) {
      const descriptor = Object.getOwnPropertyDescriptor(globalThis, name);
      saved.set(name, descriptor);
      const value: unknown =
        descriptor === undefined
          ? undefined
          : descriptor.get === undefined
            ? descriptor.value
            : descriptor.get.call(globalThis);
      Object.defineProperty(globalThis, name, {
        configurable: true,
        get() {
          reads.push(name);
          return value;
        },
      });
    }

    try {
      const { world, session, timers } = await editedAndAutosaved();
      const second = await start(world);
      valueOf(await second.session.documents.restore());
      edit(second.session, 'Again');
      await second.timers.advance(AUTOSAVE_AFTER_ENTRY_MS);
      await second.session.close();
      await session.close();
      expect(timers.pending()).toBe(0);
    } finally {
      for (const [name, descriptor] of saved) {
        if (descriptor === undefined) Reflect.deleteProperty(globalThis, name);
        else Object.defineProperty(globalThis, name, descriptor);
      }
    }

    expect(reads).toEqual([]);
  });
});

describe('the crash test: an edit autosaved, then the session lost without close', () => {
  it('offers the copy to a new session over the same storage, and restores it', async () => {
    // Steps 1 to 4.
    const world = createWorld();
    const location = await saveTrip(world.platform, serializeProject(projectNamed('Trip')));
    const savedText = textAt(world.platform, location);
    const a = await start(world);
    const entry = valueOf(await a.session.documents.open(location));
    edit(a.session, 'Edited');
    expect(a.session.store.getState().document?.dirty).toBe(true);
    await a.timers.advance(AUTOSAVE_AFTER_ENTRY_MS);
    const clockAtCopy = world.clock.value;
    const editedText = serializeProject(presentOf(a.session));
    expect(await namesInRecovery(world.platform)).toContain(RECOVERY_COPY_NAME);
    expect(copyText(world.platform)).toBe(editedText);

    // Step 5: session A is dropped without close, and nothing of its timers runs again.
    world.clock.value += 30_000;
    world.events.length = 0;

    // Steps 6 and 7.
    const b = await start(world, {
      sweep: () => {
        world.events.push('sweep');
        return Promise.resolve(OK_SWEEP);
      },
    });
    expect(world.events.slice(0, 3)).toEqual(['sweep', 'job-worker:start', 'store:recovery']);
    expect(b.session.store.getState().document).toBeUndefined();
    expect(b.session.documents.recovery()).toEqual({
      file: entry,
      modified: clockAtCopy,
      restorable: true,
    });

    // Step 8.
    valueOf(await b.session.documents.restore());
    const restored = b.session.store.getState().document;
    expect(serializeProject(restored?.revision ?? projectNamed('missing'))).toBe(editedText);
    expect(restored?.dirty).toBe(true);
    expect(restored?.file).toEqual(entry);
    expect(b.session.documents.recovery()).toBeUndefined();
    expect(textAt(world.platform, location)).toBe(savedText);
  });

  it('offers nothing when the edit was saved before the crash: the copy was deleted by the Save (RC5)', async () => {
    const { world, session } = await editedAndAutosaved();
    valueOf(await session.documents.save());
    expect(await namesInRecovery(world.platform)).toEqual([]);

    const { session: next } = await start(world);

    expect(next.documents.recovery()).toBeUndefined();
  });

  it('offers nothing when the document was never edited (no copy for a clean document)', async () => {
    const world = createWorld();
    const location = await saveTrip(world.platform, serializeProject(projectNamed('Trip')));
    const a = await start(world);
    valueOf(await a.session.documents.open(location));
    await a.timers.advance(2 * AUTOSAVE_INTERVAL_MS);
    expect(await namesInRecovery(world.platform)).toEqual([]);

    const { session } = await start(world);

    expect(session.documents.recovery()).toBeUndefined();
  });

  it('offers the first copy when the crash came during the second autosave (RC7)', async () => {
    const { world, session, timers, editedText, entry } = await editedAndAutosaved();
    edit(session, 'Edited again');
    world.platform.memory.refuseNextWrite = 'io-error';
    await timers.advance(AUTOSAVE_AFTER_ENTRY_MS);
    expect(session.store.getState().diagnostics.map(({ code }) => code)).toContain(
      'autosave-failed',
    );

    const next = await start(world);
    valueOf(await next.session.documents.restore());

    expect(next.session.documents.recovery()).toBeUndefined();
    const restored = next.session.store.getState().document;
    expect(serializeProject(restored?.revision ?? projectNamed('missing'))).toBe(editedText);
    expect(restored?.file).toEqual(entry);
  });

  it('offers an unreadable copy for discarding only', async () => {
    const { world } = await editedAndAutosaved();
    await putFile(world.platform, 'recovery', RECOVERY_COPY_NAME, 'not a project');

    const { session } = await start(world);

    expect(session.documents.recovery()?.restorable).toBe(false);
    const restored = await session.documents.restore();
    expect(!restored.ok && restored.failure.code).toBe('invalid-file');
    valueOf(await session.documents.discardRecovery());
    expect(await namesInRecovery(world.platform)).toEqual([]);
  });

  it('offers nothing to a third session once the offer was declined', async () => {
    const { world } = await editedAndAutosaved();
    const second = await start(world);
    valueOf(await second.session.documents.discardRecovery());
    expect(second.session.documents.recovery()).toBeUndefined();
    expect(await namesInRecovery(world.platform)).toEqual([]);

    const third = await start(world);

    expect(third.session.documents.recovery()).toBeUndefined();
  });

  it('restores without the saved file when it is now newer than this app reads', async () => {
    const { world, location, editedText } = await editedAndAutosaved();
    must(
      await world.platform.projectFiles.write(location, newerText(projectNamed('From the future'))),
    );

    const { session } = await start(world);
    valueOf(await session.documents.restore());

    const restored = session.store.getState().document;
    expect(serializeProject(restored?.revision ?? projectNamed('missing'))).toBe(editedText);
    expect(restored?.file).toBeUndefined();
    expect(restored?.dirty).toBe(true);
  });

  it('writes no copy for a read-only project, so a crash leaves nothing to offer', async () => {
    const world = createWorld();
    const location = await saveTrip(world.platform, newerText(projectNamed('From the future')));
    const a = await start(world);
    valueOf(await a.session.documents.open(location));
    expect(a.session.store.getState().document?.readOnly).toBeDefined();
    expect(a.session.store.execute('trim-clip', renaming('Nope'))).toEqual({
      ok: false,
      refused: 'read-only',
    });
    await a.timers.advance(2 * AUTOSAVE_INTERVAL_MS);
    expect(await namesInRecovery(world.platform)).toEqual([]);

    const { session } = await start(world);

    expect(session.documents.recovery()).toBeUndefined();
  });
});

const PHOTO_FINGERPRINT = `fp1-1000-${'a'.repeat(64)}`;
const SONG_FINGERPRINT = `fp1-4000-${'d'.repeat(64)}`;

const PHOTO_PROBE = {
  ok: true,
  value: {
    fingerprint: PHOTO_FINGERPRINT,
    size: 1000,
    media: {
      kind: 'photo',
      metadata: { mimeType: 'image/jpeg', width: 4000, height: 3000, orientation: 1 },
    },
    diagnostics: [],
  },
};

const SONG_PROBE = {
  ok: true,
  value: {
    fingerprint: SONG_FINGERPRINT,
    size: 4000,
    media: {
      kind: 'audio',
      metadata: {
        mimeType: 'audio/mp4',
        duration: 30 * S,
        codec: 'mp4a.40.2',
        sampleRate: 48_000,
        channels: 2,
      },
    },
    diagnostics: [],
  },
};

const SILENT_FINGERPRINT = `fp1-3000-${'c'.repeat(64)}`;

const SILENT_PROBE = {
  ok: true,
  value: {
    fingerprint: SILENT_FINGERPRINT,
    size: 3000,
    media: {
      kind: 'video',
      metadata: {
        mimeType: 'video/mp4',
        duration: 4 * S,
        width: 1920,
        height: 1080,
        rotation: 0,
        videoCodec: 'avc1.42E01E',
      },
    },
    diagnostics: [],
  },
};

function submitsOf(worker: ScriptedWorker): Record<string, unknown>[] {
  return worker.posted.filter((message) => message.type === 'submit');
}

function workerOf(world: World): ScriptedWorker {
  const worker = world.workers[world.workers.length - 1];
  if (worker === undefined) throw new Error('no job worker was started');
  return worker;
}

// Probes the song through the session and answers it, so the session has recorded its fingerprint.
async function recordSong(world: World, session: AppSession<Profile>): Promise<void> {
  const job = session.media.probe('opfs:media/song.m4a');
  const worker = workerOf(world);
  worker.emit('message', { type: 'done', id: submitsOf(worker).length - 1, output: SONG_PROBE });
  await job.outcome;
}

async function openTrip(world: World, session: AppSession<Profile>): Promise<void> {
  const location = await saveTrip(world.platform, serializeProject(projectNamed('Trip')));
  valueOf(await session.documents.open(location));
}

describe('the job worker and the media jobs (JW1, JW2, JW6)', () => {
  it('hands out the four media job methods and nothing of the session’s own', async () => {
    const { session } = await start(createWorld());

    expect(Object.keys(session.media).sort()).toEqual([
      'location',
      'prepareAudio',
      'probe',
      'thumbnail',
    ]);
  });

  it('runs a job through the worker the session started', async () => {
    const world = createWorld();
    const { session } = await start(world);

    const job = session.media.probe('opfs:media/song.m4a');
    workerOf(world).emit('message', { type: 'done', id: 0, output: SONG_PROBE });

    expect(submitsOf(workerOf(world))).toEqual([
      {
        type: 'submit',
        id: 0,
        kind: 'probe',
        input: { location: 'opfs:media/song.m4a' },
        priority: 'normal',
      },
    ]);
    expect(await job.outcome).toEqual({ status: 'done', output: SONG_PROBE });
    expect(session.media.location(SONG_FINGERPRINT)).toBe('opfs:media/song.m4a');
  });

  it('restarts the worker through the factory it was given when the worker fails, and runs the job there', async () => {
    const world = createWorld();
    const { session } = await start(world);
    const job = session.media.probe('opfs:media/song.m4a');

    world.workers[0]?.emit('error');
    await settle();
    workerOf(world).emit('message', { type: 'done', id: 0, output: SONG_PROBE });

    expect(world.jobWorkerStarts).toBe(2);
    expect(world.workers[0]?.terminated).toBe(1);
    expect(await job.outcome).toMatchObject({ status: 'done' });
  });

  it('reports job-worker-stopped in the store after the fourth failure', async () => {
    const world = createWorld();
    const { session } = await start(world);

    for (let failure = 0; failure < 4; failure += 1) workerOf(world).emit('error');

    expect(world.jobWorkerStarts).toBe(4);
    expect(session.store.getState().diagnostics).toEqual([
      expect.objectContaining({ key: 'job-worker-stopped', kind: 'job' }),
    ]);
  });

  it('sends dispose to the worker at close and leaves it running, so its writes may finish', async () => {
    const world = createWorld();
    const { session } = await start(world);

    await session.close();
    await session.close();

    expect(workerOf(world).posted).toEqual([{ type: 'dispose' }]);
    expect(workerOf(world).terminated).toBe(0);
  });

  it('refuses media jobs as closed after close, and starts no worker when the old one then fails', async () => {
    const world = createWorld();
    const { session } = await start(world);
    await session.close();

    workerOf(world).emit('error');

    expect(await session.media.probe('opfs:media/song.m4a').outcome).toEqual({
      status: 'refused',
      reason: 'closed',
    });
    expect(world.jobWorkerStarts).toBe(1);
  });

  it('answers the jobs in flight at close as cancelled', async () => {
    const world = createWorld();
    const { session } = await start(world);
    const job = session.media.probe('opfs:media/song.m4a');

    await session.close();

    expect(await job.outcome).toEqual({ status: 'cancelled' });
  });
});

describe('the probe of a document’s assets once it is open (JW5)', () => {
  it('probes the assets of an opened file in the background: Open resolves before any answer', async () => {
    const world = createWorld();
    const { session } = await start(world);

    await openTrip(world, session);

    expect(submitsOf(workerOf(world))).toEqual([
      {
        type: 'submit',
        id: 0,
        kind: 'probe',
        input: { location: 'C:\\media\\photo-1.jpg' },
        priority: 'background',
      },
    ]);
  });

  it('probes the assets of a new document', async () => {
    const world = createWorld();
    const { session } = await start(world);

    valueOf(await session.documents.newDocument(projectNamed('Fresh')));

    expect(submitsOf(workerOf(world)).map((message) => message.input)).toEqual([
      { location: 'C:\\media\\photo-1.jpg' },
    ]);
  });

  it('probes the assets of a restored document', async () => {
    const { world } = await editedAndAutosaved();
    const { session } = await start(world);
    const before = submitsOf(workerOf(world)).length;

    valueOf(await session.documents.restore());

    expect(submitsOf(workerOf(world)).slice(before)).toHaveLength(1);
    expect(submitsOf(workerOf(world))[before]?.input).toEqual({
      location: 'C:\\media\\photo-1.jpg',
    });
  });

  it('probes nothing when the file is refused', async () => {
    const world = createWorld();
    const { session } = await start(world);
    const chosen = must(await world.platform.projectFiles.chooseToSave('broken'));
    must(await world.platform.projectFiles.write(chosen.location, 'not a project'));

    const answer = await session.documents.open(chosen.location);

    expect(answer.ok).toBe(false);
    expect(submitsOf(workerOf(world))).toEqual([]);
  });

  it('probes nothing again when a later Open is refused and the open document has an unrecorded asset', async () => {
    const world = createWorld();
    const { session } = await start(world);
    await openTrip(world, session);
    workerOf(world).emit('message', {
      type: 'failed',
      id: 0,
      code: 'source-unavailable',
      message: 'gone',
    });
    await settle();
    const chosen = must(await world.platform.projectFiles.chooseToSave('broken'));
    must(await world.platform.projectFiles.write(chosen.location, 'not a project'));

    const answer = await session.documents.open(chosen.location);

    expect(answer.ok).toBe(false);
    expect(submitsOf(workerOf(world))).toHaveLength(1);
  });

  it('probes nothing for an operation that does not open a document', async () => {
    const world = createWorld();
    const { session } = await start(world);
    await openTrip(world, session);
    workerOf(world).emit('message', { type: 'done', id: 0, output: PHOTO_PROBE });
    await settle();

    valueOf(await session.documents.save());
    valueOf(await session.documents.close());

    expect(submitsOf(workerOf(world))).toHaveLength(1);
  });

  it('records the asset’s fingerprint once its probe answers the same one, so jobs for it are posted', async () => {
    const world = createWorld();
    const { session } = await start(world);
    await openTrip(world, session);
    expect(session.media.location(PHOTO_FINGERPRINT)).toBeUndefined();

    workerOf(world).emit('message', { type: 'done', id: 0, output: PHOTO_PROBE });
    await settle();
    session.media.thumbnail(PHOTO_FINGERPRINT, { side: 192 });

    expect(session.media.location(PHOTO_FINGERPRINT)).toBe('C:\\media\\photo-1.jpg');
    expect(submitsOf(workerOf(world))[1]?.input).toMatchObject({
      location: 'C:\\media\\photo-1.jpg',
      fingerprint: PHOTO_FINGERPRINT,
      media: 'photo',
    });
  });

  it('reports a job diagnostic when the file’s fingerprint is not the project’s, and refuses jobs for it', async () => {
    const world = createWorld();
    const { session } = await start(world);
    await openTrip(world, session);

    workerOf(world).emit('message', {
      type: 'done',
      id: 0,
      output: { ...PHOTO_PROBE, value: { ...PHOTO_PROBE.value, fingerprint: SONG_FINGERPRINT } },
    });
    await settle();

    expect(session.store.getState().diagnostics).toEqual([
      expect.objectContaining({ code: 'asset-fingerprint-mismatch', kind: 'job' }),
    ]);
    expect(await session.media.thumbnail(PHOTO_FINGERPRINT, { side: 192 }).outcome).toEqual({
      status: 'refused',
      reason: 'unknown-fingerprint',
    });
  });
});

describe('the feed path (FI1 to FI5)', () => {
  const notPrepared = {
    code: 'not-prepared',
    fingerprint: SONG_FINGERPRINT,
    message: 'The audio is not prepared',
  } as const;

  it('turns an issue into a feed diagnostic of the store', async () => {
    const { session } = await start(createWorld());

    session.reportFeedIssues([
      { code: 'io-error', fingerprint: SONG_FINGERPRINT, message: 'read' },
    ]);

    expect(session.store.getState().diagnostics).toEqual([
      {
        key: `feed:io-error:${SONG_FINGERPRINT}`,
        kind: 'feed',
        code: 'io-error',
        message: 'read',
        fingerprint: SONG_FINGERPRINT,
      },
    ]);
  });

  it('prepares the audio of a recorded fingerprint, then clears the diagnostic and reopens each target', async () => {
    const world = createWorld();
    const { session } = await start(world);
    await recordSong(world, session);
    const reopened: string[] = [];
    session.addReopenTarget({ reopen: (fingerprint) => reopened.push(fingerprint) });

    session.reportFeedIssues([notPrepared]);
    const worker = workerOf(world);

    expect(submitsOf(worker)[1]).toMatchObject({
      kind: 'prepared-audio',
      input: { location: 'opfs:media/song.m4a', fingerprint: SONG_FINGERPRINT },
    });
    expect(reopened).toEqual([]);
    worker.emit('message', {
      type: 'done',
      id: 1,
      output: { audio: 'prepared', location: 'opfs:pcm/song', frames: 48_000, cached: false },
    });
    await settle();

    expect(reopened).toEqual([SONG_FINGERPRINT]);
    expect(session.store.getState().diagnostics).toEqual([]);
  });

  it('submits no job for a fingerprint the session never probed, and keeps the diagnostic', async () => {
    const world = createWorld();
    const { session } = await start(world);

    session.reportFeedIssues([notPrepared]);

    expect(submitsOf(workerOf(world))).toEqual([]);
    expect(session.store.getState().diagnostics).toHaveLength(1);
  });

  it('does not call a target that was removed', async () => {
    const world = createWorld();
    const { session } = await start(world);
    await recordSong(world, session);
    const reopened: string[] = [];
    const remove = session.addReopenTarget({ reopen: (fingerprint) => reopened.push(fingerprint) });
    session.reportFeedIssues([notPrepared]);

    remove();
    workerOf(world).emit('message', {
      type: 'done',
      id: 1,
      output: { audio: 'prepared', location: 'opfs:pcm/song', frames: 48_000, cached: false },
    });
    await settle();

    expect(reopened).toEqual([]);
  });

  it('calls no target when the job fails', async () => {
    const world = createWorld();
    const { session } = await start(world);
    await recordSong(world, session);
    const reopened: string[] = [];
    session.addReopenTarget({ reopen: (fingerprint) => reopened.push(fingerprint) });
    session.reportFeedIssues([notPrepared]);

    workerOf(world).emit('message', {
      type: 'failed',
      id: 1,
      code: 'source-unavailable',
      message: 'gone',
    });
    await settle();

    expect(reopened).toEqual([]);
    expect(session.store.getState().diagnostics.map((diagnostic) => diagnostic.key)).toEqual([
      `feed:not-prepared:${SONG_FINGERPRINT}`,
      `prepared-audio-failed:${SONG_FINGERPRINT}`,
    ]);
  });

  it('clears the diagnostic of a video with no audio track once its one job answers none, with no reopen and no second job', async () => {
    const world = createWorld();
    const { session } = await start(world);
    const job = session.media.probe('opfs:media/silent.mp4');
    workerOf(world).emit('message', { type: 'done', id: 0, output: SILENT_PROBE });
    await job.outcome;
    const reopened: string[] = [];
    session.addReopenTarget({ reopen: (fingerprint) => reopened.push(fingerprint) });
    const silent = { ...notPrepared, fingerprint: SILENT_FINGERPRINT };

    session.reportFeedIssues([silent]);
    expect(submitsOf(workerOf(world))).toHaveLength(2);
    workerOf(world).emit('message', { type: 'done', id: 1, output: { audio: 'none' } });
    await settle();
    session.reportFeedIssues([]);

    expect(session.store.getState().diagnostics).toEqual([]);
    expect(reopened).toEqual([]);
    session.reportFeedIssues([silent]);
    expect(submitsOf(workerOf(world))).toHaveLength(2);
  });
});
