import { startAppSession } from '@moviemaker/app-state';
import type { AppSession, JobWorker, StagedSweepResult } from '@moviemaker/app-state';
import type { AssetPlatform } from '@moviemaker/core';
import type { AppPaths, MediaAccess, ProjectFiles } from '@moviemaker/platform';
import { browserSupport, sweepStagedFiles } from '@moviemaker/platform/browser';

import { createCapabilityProfileSource } from './capability-profile';
import type { CapabilityProfile } from './capability-profile';
import { RUNNING_ASSET_PLATFORM } from './media-plan';
import { createBrowserPlatform } from './platform';
import { createPlaygroundPlayback } from './playback-controller';
import type { PlaybackAudioParts, PlaygroundPlayback } from './playback-controller';

export type PlaygroundSession = AppSession<CapabilityProfile>;

export interface PlaygroundSessionPorts {
  readonly projectFiles: ProjectFiles;
  readonly appPaths: AppPaths;
  readonly access: MediaAccess;
  readonly sweep: () => Promise<StagedSweepResult>;
  readonly startJobWorker: () => JobWorker;
  readonly capabilities: Promise<CapabilityProfile>;
}

// The key `media-plan.ts` writes its asset locations under: the running system's.
export const ASSET_PLATFORM: AssetPlatform = RUNNING_ASSET_PLATFORM;

export function startPlaygroundSession(ports: PlaygroundSessionPorts): Promise<PlaygroundSession> {
  return startAppSession<CapabilityProfile>({ ...ports, assetPlatform: ASSET_PLATFORM });
}

/** The page gives it the renderer and media parts; the session's store gets the composed profile. */
export const capabilityProfileSource = createCapabilityProfileSource({ platform: browserSupport });

let started: Promise<PlaygroundSession> | undefined;
let current: PlaygroundSession | undefined;

/** The page's one session, started on the first call; a second job worker beside the hooks' own. */
export function startBrowserSession(): Promise<PlaygroundSession> {
  started ??= (() => {
    const platform = createBrowserPlatform();
    return startPlaygroundSession({
      projectFiles: platform.projectFiles,
      appPaths: platform.appPaths,
      access: platform.mediaAccess,
      sweep: () => sweepStagedFiles(),
      startJobWorker: () =>
        new Worker(new URL('./media-jobs.worker.ts', import.meta.url), { type: 'module' }),
      capabilities: capabilityProfileSource.profile,
    }).then((session) => {
      current = session;
      return session;
    });
  })();
  return started;
}

let startedPlayback: Promise<PlaygroundPlayback> | undefined;

/** The page's one playback controller, made on the first call once the session has started. */
export function startBrowserPlayback(audio: PlaybackAudioParts): Promise<PlaygroundPlayback> {
  startedPlayback ??= startBrowserSession().then((session) =>
    createPlaygroundPlayback({ session, assetPlatform: ASSET_PLATFORM, audio, page: document }),
  );
  return startedPlayback;
}

/** What the Chrome specs call on the page. */
export interface AppSessionHook {
  /** The store's capability slice; undefined until the session has been started and the profile is in. */
  capabilities(): CapabilityProfile | undefined;
}

export function installAppSessionHook(): void {
  const hook: AppSessionHook = { capabilities: () => current?.store.getState().capabilities };
  const host = globalThis as { moviemakerPlayground?: object };
  host.moviemakerPlayground = { ...host.moviemakerPlayground, appSession: hook };
}
