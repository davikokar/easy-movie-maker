import { describe, expect, it, vi } from 'vitest';
import { createExportController, EXPORT_SETTINGS_1080P } from '@moviemaker/app-state';
import type * as AppStateModule from '@moviemaker/app-state';
import type {
  ExportController,
  ExportOutcome,
  ExportProblem,
  ExportRun,
  ExportState,
} from '@moviemaker/app-state';
import { asAssetId } from '@moviemaker/core';
import { createFakePlatform } from '@moviemaker/platform/testing';

import { startPlaygroundSession } from './app-session';
import { createCapabilityProfileSource } from './capability-profile';
import { fixtures } from './fixtures';
import { createPlaygroundExport } from './export-controller';
import type { PlaygroundExportParts } from './export-controller';

vi.mock('@moviemaker/app-state', async (importOriginal) => {
  const original = await importOriginal<typeof AppStateModule>();
  return { ...original, createExportController: vi.fn(original.createExportController) };
});

const RUN: ExportRun = { number: 1, project: { opened: 1, name: 'Movie' } };

interface FakeController extends ExportController {
  state: ExportState;
  readonly calls: unknown[][];
}

// A controller whose `start` moves the state the way the test says and answers what the test says.
function fakeController(
  onStart: (controller: FakeController) => Promise<ExportOutcome>,
  log: string[] = [],
  disposing: Promise<void> = Promise.resolve(),
): FakeController {
  const controller: FakeController = {
    state: { status: 'idle' },
    calls: [],
    getState: () => controller.state,
    subscribe: () => () => undefined,
    start(...args) {
      controller.calls.push(args);
      return onStart(controller);
    },
    cancel: () => Promise.resolve({ status: 'not-running' }),
    dispose() {
      log.push('dispose export controller');
      return disposing.then(() => void log.push('export controller disposed'));
    },
  };
  return controller;
}

async function startSession() {
  const platform = createFakePlatform();
  const profiles = createCapabilityProfileSource({
    platform: () => ({
      opfs: true,
      writableFiles: true,
      moveFile: true,
      abortSignalAny: true,
      webLocks: true,
      wakeLock: true,
      secureContext: true,
      missing: [],
    }),
    device: () => ({ hardwareConcurrency: 4, deviceMemoryGiB: null, crossOriginIsolated: true }),
    log: () => undefined,
  });
  return startPlaygroundSession({
    projectFiles: platform.projectFiles,
    appPaths: platform.appPaths,
    access: platform.mediaAccess,
    sweep: () => Promise.resolve({ ok: true, value: { removed: 0, kept: 0, failed: 0 } }),
    startJobWorker: () => ({
      postMessage: () => undefined,
      addEventListener: () => undefined,
      terminate: () => undefined,
    }),
    capabilities: profiles.profile,
  });
}

function parts(): PlaygroundExportParts {
  const platform = createFakePlatform();
  return {
    exportSink: platform.exportSink,
    keepAwake: platform.keepAwake,
    soundSource: { open: () => Promise.reject(new Error('no sound in this test')) },
    startExportWorker: () => {
      throw new Error('no worker in a Node test');
    },
    timers: { now: () => 0, setTimeout: () => 0, clearTimeout: () => undefined },
  };
}

async function made(controller: FakeController, log: string[] = []) {
  vi.mocked(createExportController).mockReturnValueOnce(controller);
  const session = await startSession();
  const pauses: string[] = [];
  const export_ = createPlaygroundExport({
    session,
    assetPlatform: 'windows',
    parts: parts(),
    pausePlayback: () => void pauses.push('pause'),
    closePlayback: () => {
      log.push('close playback');
      return Promise.resolve();
    },
  });
  return { export_, pauses };
}

describe('the playground’s export wiring', () => {
  it('XG5: pauses playback, in the same task, for a start that was accepted', async () => {
    const controller = fakeController((self) => {
      self.state = { status: 'checking', run: RUN };
      return Promise.resolve({ status: 'cancelled' });
    });
    const { export_, pauses } = await made(controller);
    const options = { name: 'Holiday', acceptProblems: true };

    const answer = export_.start(EXPORT_SETTINGS_1080P, options);

    expect(pauses).toEqual(['pause']);
    expect(controller.calls).toEqual([[EXPORT_SETTINGS_1080P, options]]);
    expect(await answer).toEqual({ status: 'cancelled' });
    expect(pauses).toHaveLength(1);
  });

  it('XG5: pauses playback once for a start that later answers problems', async () => {
    const problems: ExportProblem[] = [
      { code: 'missing-asset', severity: 'warning', assetId: asAssetId('a') },
    ];
    const controller = fakeController((self) => {
      self.state = { status: 'checking', run: RUN };
      return Promise.resolve({ status: 'refused', reason: 'problems', problems });
    });
    const { export_, pauses } = await made(controller);

    const answer = await export_.start(EXPORT_SETTINGS_1080P);

    expect(answer).toEqual({ status: 'refused', reason: 'problems', problems });
    expect(pauses).toEqual(['pause']);
  });

  it('XG5: does not pause playback for a start refused at once', async () => {
    const controller = fakeController(() =>
      Promise.resolve({ status: 'refused', reason: 'no-document' }),
    );
    const { export_, pauses } = await made(controller);

    const answer = await export_.start(EXPORT_SETTINGS_1080P);

    expect(answer).toEqual({ status: 'refused', reason: 'no-document' });
    expect(pauses).toEqual([]);
  });

  it('XG5: does not pause playback again for a start refused as busy while one runs', async () => {
    const controller = fakeController(() => Promise.resolve({ status: 'refused', reason: 'busy' }));
    controller.state = { status: 'checking', run: RUN };
    const { export_, pauses } = await made(controller);

    const answer = await export_.start(EXPORT_SETTINGS_1080P);

    expect(answer).toEqual({ status: 'refused', reason: 'busy' });
    expect(pauses).toEqual([]);
  });

  it('XG6: ends the export controller, then playback and the session, each after the one before settled', async () => {
    const log: string[] = [];
    let release: () => void = () => undefined;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    const controller = fakeController(() => Promise.resolve({ status: 'cancelled' }), log, held);
    const { export_ } = await made(controller, log);

    const closing = export_.close();
    const again = export_.close();
    await Promise.resolve();
    await Promise.resolve();
    expect(log).toEqual(['dispose export controller']);

    release();
    await closing;
    await again;

    expect(again).toBe(closing);
    expect(log).toEqual([
      'dispose export controller',
      'export controller disposed',
      'close playback',
    ]);
  });

  it('gives the controller the page’s parts and a resolver for the running system’s locations', async () => {
    const controller = fakeController(() => Promise.resolve({ status: 'cancelled' }));
    const { export_ } = await made(controller);
    const [options] = vi.mocked(createExportController).mock.lastCall ?? [];

    expect(export_.controller).toBe(controller);
    const [asset] = Object.values(fixtures['missing-photos'].assets);
    if (asset === undefined) throw new Error('the fixture has an asset');
    const located = { ...asset, locations: { windows: 'opfs:media/a.jpg' } };
    expect(options?.resolveAsset(located, 'export')).toEqual({
      variant: 'original',
      source: 'opfs:media/a.jpg',
    });
    expect(options?.resolveAsset({ ...asset, locations: {} }, 'export')).toBeUndefined();
  });
});
