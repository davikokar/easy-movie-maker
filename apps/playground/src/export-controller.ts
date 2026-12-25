import { createExportController } from '@moviemaker/app-state';
import type {
  ExportController,
  ExportOutcome,
  ExportSession,
  ExportSettings,
  ExportStartOptions,
  ExportState,
  ExportWorker,
  SessionTimers,
} from '@moviemaker/app-state';
import type { AssetPlatform } from '@moviemaker/core';
import type { ExportSink, KeepAwake } from '@moviemaker/platform';
import type { PreparedAudioSource } from '@moviemaker/audio';

import { resolveAssetUnder } from './playback-controller';

// No `react` and no `?worker` import here: a Node test loads this file, so the worker comes in as a function.

export interface PlaygroundExportParts {
  readonly exportSink: ExportSink;
  readonly keepAwake: KeepAwake;
  readonly soundSource: PreparedAudioSource;
  readonly startExportWorker: () => ExportWorker;
  readonly timers: SessionTimers;
}

export interface PlaygroundExportOptions<P> {
  readonly session: ExportSession<P>;
  /** `resolveAssetUnder` makes the resolver, as for playback. */
  readonly assetPlatform: AssetPlatform;
  readonly parts: PlaygroundExportParts;
  /** `pause()` of whichever playback controller the page shows. */
  readonly pausePlayback: () => void;
  /** Ends the playback controller, then the session: `PlaygroundPlayback.close`. */
  readonly closePlayback: () => Promise<void>;
}

export interface PlaygroundExport {
  readonly controller: ExportController;
  /** The controller's `start`, then `pausePlayback` unless it was refused at once. */
  start(settings: ExportSettings, options?: ExportStartOptions): Promise<ExportOutcome>;
  /** Disposes the export controller, waits for it, then calls `closePlayback`. Idempotent. */
  close(): Promise<void>;
}

const runOf = (state: ExportState) => (state.status === 'idle' ? undefined : state.run);

/** One controller for the session, made after it started. */
export function createPlaygroundExport<P>(options: PlaygroundExportOptions<P>): PlaygroundExport {
  const { parts } = options;
  const controller = createExportController<P>({
    session: options.session,
    resolveAsset: resolveAssetUnder(options.assetPlatform),
    exportSink: parts.exportSink,
    keepAwake: parts.keepAwake,
    soundSource: parts.soundSource,
    startExportWorker: parts.startExportWorker,
    timers: parts.timers,
  });
  let closing: Promise<void> | undefined;
  return {
    controller,
    start(settings, startOptions) {
      const before = runOf(controller.getState());
      const answer = controller.start(settings, startOptions);
      // A refusal at once leaves no new run in `checking`; `problems` is answered later.
      const after = controller.getState();
      if (after.status === 'checking' && after.run !== before) options.pausePlayback();
      return answer;
    },
    close() {
      closing ??= (async () => {
        await controller.dispose();
        await options.closePlayback();
      })();
      return closing;
    },
  };
}
