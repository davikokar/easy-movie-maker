import { describe, expect, it, vi } from 'vitest';
import type { JobWorker } from '@moviemaker/app-state';
import type { AssetPlatform, Project } from '@moviemaker/core';
import type { MediaCapabilities } from '@moviemaker/media';
import type { BrowserSupport } from '@moviemaker/platform/browser';
import { createFakePlatform } from '@moviemaker/platform/testing';

import { ASSET_PLATFORM, startPlaygroundSession } from './app-session';
import type { PlaygroundSessionPorts } from './app-session';
import { createCapabilityProfileSource } from './capability-profile';
import { fixtures } from './fixtures';
import { RUNNING_ASSET_PLATFORM } from './media-plan';

const media: MediaCapabilities = {
  webCodecs: { videoDecoder: true, videoEncoder: true, audioDecoder: true, audioEncoder: true },
  checks: [],
  maxDecoders: 2,
};

const support: BrowserSupport = {
  opfs: true,
  writableFiles: true,
  moveFile: true,
  abortSignalAny: true,
  webLocks: true,
  wakeLock: true,
  secureContext: true,
  missing: [],
};

function fakeWorker(): JobWorker {
  return {
    postMessage: () => undefined,
    addEventListener: () => undefined,
    terminate: () => undefined,
  };
}

function ports(events: string[], overrides: Partial<PlaygroundSessionPorts> = {}) {
  const platform = createFakePlatform();
  const profiles = createCapabilityProfileSource({
    platform: () => support,
    device: () => ({ hardwareConcurrency: 4, deviceMemoryGiB: null, crossOriginIsolated: true }),
    log: () => undefined,
  });
  const given: PlaygroundSessionPorts = {
    projectFiles: platform.projectFiles,
    appPaths: platform.appPaths,
    access: platform.mediaAccess,
    sweep: () => {
      events.push('sweep');
      return Promise.resolve({ ok: true, value: { removed: 0, kept: 0, failed: 0 } });
    },
    startJobWorker: () => {
      events.push('job worker');
      return fakeWorker();
    },
    capabilities: profiles.profile,
    ...overrides,
  };
  return { given, profiles };
}

describe('startPlaygroundSession', () => {
  it('hands the composed capability profile to the store, and only when it is composed', async () => {
    const { given, profiles } = ports([]);
    const session = await startPlaygroundSession(given);
    expect(session.store.getState().capabilities).toBeUndefined();

    profiles.setRenderer({ webgl2: true, maxTextureSize: 4096, renderer: 'r' });
    profiles.setMedia(media);
    const profile = await profiles.profile;

    expect(session.store.getState().capabilities).toBe(profile);
    expect(profile.platform).toEqual(support);
    await session.close();
  });

  it('sweeps the staged files, then starts one job worker', async () => {
    const events: string[] = [];
    const session = await startPlaygroundSession(ports(events).given);

    expect(events).toEqual(['sweep', 'job worker']);
    await session.close();
  });

  it('starts with no document open and no recovery offer over an empty store', async () => {
    const session = await startPlaygroundSession(ports([]).given);

    expect(session.store.getState().document).toBeUndefined();
    expect(session.documents.recovery()).toBeUndefined();
    await session.close();
  });

  it('reads asset locations under the key media-plan writes: the running system’s', async () => {
    expect(ASSET_PLATFORM).toBe(RUNNING_ASSET_PLATFORM);
    const locatedUnder = (key: AssetPlatform): Project => {
      const { assets, ...rest } = fixtures['missing-photos'];
      return {
        ...rest,
        assets: Object.fromEntries(
          Object.entries(assets).map(([id, asset]) => [
            id,
            { ...asset, locations: { [key]: `opfs:media/${asset.fileName}` } },
          ]),
        ),
      };
    };
    const elsewhere: AssetPlatform = ASSET_PLATFORM === 'windows' ? 'macos' : 'windows';
    const probed = async (project: Project) => {
      const posted: unknown[] = [];
      const session = await startPlaygroundSession(
        ports([], {
          startJobWorker: () => ({
            ...fakeWorker(),
            postMessage: (message) => posted.push(message),
          }),
        }).given,
      );
      await session.documents.newDocument(project);
      const codes = session.store.getState().diagnostics.map((diagnostic) => diagnostic.code);
      await session.close();
      return { codes, posted: JSON.stringify(posted) };
    };

    const here = await probed(locatedUnder(ASSET_PLATFORM));
    const there = await probed(locatedUnder(elsewhere));

    expect(here.codes).not.toContain('asset-location-missing');
    expect(here.posted).toContain('opfs:media/');
    expect(there.codes).toContain('asset-location-missing');
    expect(there.posted).not.toContain('opfs:media/');
  });

  it('follows the system the navigator names, not a fixed key', async () => {
    vi.resetModules();
    vi.stubGlobal('navigator', { userAgentData: { platform: 'macOS' }, platform: 'MacIntel' });
    try {
      const loaded = await import('./app-session');

      expect(loaded.ASSET_PLATFORM).toBe('macos');
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
