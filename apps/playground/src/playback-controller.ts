import { createPlaybackController } from '@moviemaker/app-state';
import type {
  AppSession,
  PlaybackAudioPorts,
  PlaybackController,
  PlaybackEnginePort,
  PlaybackFeeder,
  PlaybackOptions,
  PlaybackScheduler,
} from '@moviemaker/app-state';
import { MIX_SAMPLE_RATE } from '@moviemaker/audio';
import type { AssetPlatform } from '@moviemaker/core';

// No `react` and no `?worker&url` import here: a Node test loads this file, so the worklet's URL comes in as a parameter.

type AssetResolver = PlaybackOptions<unknown>['resolveAsset'];

/** The page's time and frames; the controller reads no DOM global itself. */
export function pageScheduler(): PlaybackScheduler {
  return {
    now: () => performance.now(),
    requestFrame: (callback) => requestAnimationFrame(callback),
    cancelFrame: (handle) => cancelAnimationFrame(handle as number),
    setTimeout: (callback, ms) => setTimeout(callback, ms),
    clearTimeout: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
  };
}

/** An asset resolves to the location stored under the running system's key, as the media plan's does. */
export function resolveAssetUnder(assetPlatform: AssetPlatform): AssetResolver {
  return (asset) => {
    const source = asset.locations[assetPlatform];
    return source === undefined ? undefined : { variant: 'original', source };
  };
}

export interface PlaybackAudioParts {
  /** The bundled worklet module's URL. */
  readonly workletUrl: string;
  /** Starts one feeding worker; called once per host. */
  readonly startFeeder: () => PlaybackFeeder;
  /** Default: `new AudioContext(options)`. */
  readonly createAudioContext?: (options: AudioContextOptions) => AudioContext;
}

export function createPlaybackAudioPorts(parts: PlaybackAudioParts): PlaybackAudioPorts {
  const create = parts.createAudioContext ?? ((options) => new AudioContext(options));
  return {
    createContext: () => create({ sampleRate: MIX_SAMPLE_RATE }),
    workletUrl: parts.workletUrl,
    startFeeder: parts.startFeeder,
  };
}

/** The part of the view's `Worker` the port uses. */
export type EngineWorkerLike = Pick<
  PlaybackEnginePort,
  'addEventListener' | 'removeEventListener'
> & {
  postMessage(message: Parameters<PlaybackEnginePort['postMessage']>[0]): void;
};

/** The view's worker as the controller's engine port; `nextRequestId` is the view's one counter, shared with its captures. */
export function enginePortOver(
  worker: EngineWorkerLike,
  nextRequestId: () => number,
  onPost: (message: Parameters<PlaybackEnginePort['postMessage']>[0]) => void = () => undefined,
): PlaybackEnginePort {
  return {
    postMessage: (message) => {
      onPost(message);
      worker.postMessage(message);
    },
    addEventListener: (type, listener) => worker.addEventListener(type, listener),
    removeEventListener: (type, listener) => worker.removeEventListener(type, listener),
    nextRequestId,
  };
}

/** `setHidden(document.hidden)` at each `visibilitychange`; answers the stop. */
export function followVisibility(
  page: Pick<Document, 'hidden' | 'addEventListener' | 'removeEventListener'>,
  controller: Pick<PlaybackController, 'setHidden'>,
): () => void {
  const changed = (): void => controller.setHidden(page.hidden);
  page.addEventListener('visibilitychange', changed);
  return () => page.removeEventListener('visibilitychange', changed);
}

export interface PlaygroundPlaybackOptions<P> {
  readonly session: AppSession<P>;
  readonly assetPlatform: AssetPlatform;
  readonly audio: PlaybackAudioParts;
  readonly page: Pick<Document, 'hidden' | 'addEventListener' | 'removeEventListener'>;
  readonly scheduler?: PlaybackScheduler;
}

export interface PlaygroundPlayback {
  readonly controller: PlaybackController;
  /** Disposes the controller, then closes the session it plays. */
  close(): Promise<void>;
}

/** One controller for the session, made after it started. */
export function createPlaygroundPlayback<P>(
  options: PlaygroundPlaybackOptions<P>,
): PlaygroundPlayback {
  const { session } = options;
  const controller = createPlaybackController<P>({
    session,
    resolveAsset: resolveAssetUnder(options.assetPlatform),
    audio: createPlaybackAudioPorts(options.audio),
    scheduler: options.scheduler ?? pageScheduler(),
  });
  const stopFollowing = followVisibility(options.page, controller);
  return {
    controller,
    async close() {
      stopFollowing();
      await controller.dispose();
      await session.close();
    },
  };
}
