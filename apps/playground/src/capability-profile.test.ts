import { describe, expect, it } from 'vitest';
import type { EditPlan, VideoMetadata } from '@moviemaker/core';
import type { WorkerMessage } from '@moviemaker/engine';
import type { CodecSupport, MediaCapabilities } from '@moviemaker/media';
import type { BrowserSupport } from '@moviemaker/platform/browser';

import {
  VIDEO_CODEC_UNSUPPORTED,
  composeCapabilityProfile,
  publishCapabilityProfile,
  readDevice,
  refusedVideoDiagnostics,
  rendererFromMessage,
  summarizeCapabilityProfile,
} from './capability-profile';
import type { CapabilityProfile } from './capability-profile';
import type { StoredMedia } from './media-plan';

const media: MediaCapabilities = {
  webCodecs: { videoDecoder: true, videoEncoder: true, audioDecoder: true, audioEncoder: false },
  checks: [
    {
      check: {
        id: 'decode-h264-1080p',
        kind: 'video-decode',
        codec: 'avc1.640028',
        width: 1920,
        height: 1080,
      },
      support: 'supported',
    },
    { check: { id: 'decode-av1-1080p', kind: 'video-decode', codec: 'av01' }, support: 'unknown' },
  ],
  maxDecoders: 2,
};

const platform: BrowserSupport = {
  opfs: true,
  writableFiles: true,
  moveFile: true,
  abortSignalAny: true,
  webLocks: false,
  wakeLock: true,
  secureContext: true,
  missing: ['webLocks'],
};

const ready: WorkerMessage = { type: 'ready', maxTextureSize: 16384, renderer: 'ANGLE (Intel)' };

describe('rendererFromMessage', () => {
  it('reads the limit and the name from the ready message', () => {
    expect(rendererFromMessage(ready)).toEqual({
      webgl2: true,
      maxTextureSize: 16384,
      renderer: 'ANGLE (Intel)',
    });
  });

  it('reports no WebGL 2 and no limit when the engine could not get a context', () => {
    const unavailable: WorkerMessage = {
      type: 'diagnostic',
      diagnostic: { code: 'webgl2-unavailable', severity: 'error' },
    };
    expect(rendererFromMessage(unavailable)).toEqual({
      webgl2: false,
      maxTextureSize: 0,
      renderer: '',
    });
  });

  it('ignores every other message', () => {
    const lost: WorkerMessage = {
      type: 'diagnostic',
      diagnostic: { code: 'context-lost', severity: 'warning' },
    };
    expect(rendererFromMessage(lost)).toBeUndefined();
    expect(rendererFromMessage({ type: 'frame-ready', requestId: 1, t: 0 })).toBeUndefined();
  });
});

describe('readDevice', () => {
  it('reads the cores, the memory, and the isolation of the global object', () => {
    expect(
      readDevice({
        navigator: { hardwareConcurrency: 8, deviceMemory: 4 },
        crossOriginIsolated: true,
      }),
    ).toEqual({ hardwareConcurrency: 8, deviceMemoryGiB: 4, crossOriginIsolated: true });
  });

  it('answers 0, null, and false where the browser says nothing', () => {
    expect(readDevice({})).toEqual({
      hardwareConcurrency: 0,
      deviceMemoryGiB: null,
      crossOriginIsolated: false,
    });
  });
});

describe('composeCapabilityProfile', () => {
  const parts: CapabilityProfile = {
    renderer: { webgl2: true, maxTextureSize: 16384, renderer: 'ANGLE (Intel)' },
    media,
    platform,
    device: { hardwareConcurrency: 8, deviceMemoryGiB: null, crossOriginIsolated: false },
  };

  it('holds every part as it was given', () => {
    const profile = composeCapabilityProfile(parts);
    expect(profile.renderer).toEqual(parts.renderer);
    expect(profile.media).toEqual(media);
    expect(profile.platform).toEqual(platform);
    expect(profile.device).toEqual(parts.device);
  });

  it('is plain data: equal after a structured clone and a JSON round trip', () => {
    const profile = composeCapabilityProfile(parts);
    expect(structuredClone(profile)).toEqual(profile);
    expect(JSON.parse(JSON.stringify(profile))).toEqual(profile);
  });

  it('is not changed by a later change to a part', () => {
    const changing = { ...parts, platform: { ...platform, missing: ['webLocks'] } };
    const profile = composeCapabilityProfile(changing);
    changing.platform.missing.push('opfs');
    expect(profile.platform.missing).toEqual(['webLocks']);
  });

  it('composes the profile of an engine without WebGL 2', () => {
    const none = rendererFromMessage({
      type: 'diagnostic',
      diagnostic: { code: 'webgl2-unavailable', severity: 'error' },
    });
    if (none === undefined) throw new Error('webgl2-unavailable gave no renderer part');
    const profile = composeCapabilityProfile({ ...parts, renderer: none });
    expect(profile.renderer).toEqual({ webgl2: false, maxTextureSize: 0, renderer: '' });
    expect(summarizeCapabilityProfile(profile)).toContain('WebGL 2 no');
  });

  it('summarizes the limit, the decoders, and what the browser lacks', () => {
    expect(summarizeCapabilityProfile(composeCapabilityProfile(parts))).toBe(
      'WebGL 2 yes, texture 16384 px, 2 decoders, browser APIs missing: webLocks',
    );
  });
});

describe('publishCapabilityProfile', () => {
  const profile = composeCapabilityProfile({
    renderer: { webgl2: true, maxTextureSize: 4096, renderer: 'r' },
    media,
    platform,
    device: { hardwareConcurrency: 1, deviceMemoryGiB: null, crossOriginIsolated: false },
  });

  it('logs and exposes the profile once, and never changes it', () => {
    const host: { __moviemakerCapabilityProfile?: CapabilityProfile } = {};
    const logged: CapabilityProfile[] = [];
    const log = (_message: string, logging: CapabilityProfile) => logged.push(logging);
    const other = { ...profile, device: { ...profile.device, hardwareConcurrency: 2 } };

    expect(publishCapabilityProfile(profile, host, log)).toBe(true);
    expect(publishCapabilityProfile(other, host, log)).toBe(false);
    expect(host.__moviemakerCapabilityProfile).toBe(profile);
    expect(logged).toEqual([profile]);
  });
});

describe('refusedVideoDiagnostics', () => {
  const video = (videoCodec: string): StoredMedia['probed'] => ({
    fingerprint: `fp1-1000-${'a'.repeat(64)}`,
    size: 1000,
    diagnostics: [],
    media: {
      kind: 'video',
      metadata: {
        mimeType: 'video/mp4',
        duration: 1_000_000,
        width: 320,
        height: 180,
        rotation: 0,
        videoCodec,
      },
    },
  });
  const photo: StoredMedia['probed'] = {
    fingerprint: `fp1-1000-${'b'.repeat(64)}`,
    size: 1000,
    diagnostics: [],
    media: {
      kind: 'photo',
      metadata: { mimeType: 'image/png', width: 64, height: 48, orientation: 1 },
    },
  };

  const stored: StoredMedia[] = [
    { name: 'photo', location: 'opfs:data/p', probed: photo },
    { name: 'good', location: 'opfs:data/g', probed: video('avc1.42E01E') },
    { name: 'refused', location: 'opfs:data/r', probed: video('av01.refused') },
    { name: 'unsure', location: 'opfs:data/u', probed: video('av01.unsure') },
  ];
  // Only the fields the diagnostics read: a video layer's asset and its source.
  const layer = (assetId: string, source: string) => ({
    kind: 'video' as const,
    assetId,
    media: { variant: 'original' as const, source },
  });
  const plan = {
    visual: [
      { layer: layer('asset-good', 'opfs:data/g') },
      {
        layer: layer('asset-unsure', 'opfs:data/u'),
        transition: { outgoing: layer('asset-refused', 'opfs:data/r') },
      },
    ],
  } as unknown as EditPlan;

  const answers: Record<string, CodecSupport> = {
    'avc1.42E01E': 'supported',
    'av01.refused': 'unsupported',
    'av01.unsure': 'unknown',
  };
  const check = async (metadata: VideoMetadata) => answers[metadata.videoCodec] ?? 'unknown';

  it('names the asset of each video whose codec the browser refuses, before anything is decoded', async () => {
    expect(await refusedVideoDiagnostics(stored, plan, check)).toEqual([
      `${VIDEO_CODEC_UNSUPPORTED} asset-refused`,
    ]);
  });

  it('asks about videos only, one answer each', async () => {
    const asked: string[] = [];
    await refusedVideoDiagnostics(stored, plan, async (metadata) => {
      asked.push(metadata.videoCodec);
      return 'supported';
    });
    expect(asked).toEqual(['avc1.42E01E', 'av01.refused', 'av01.unsure']);
  });

  it('reports nothing when every codec is supported or unknown', async () => {
    expect(await refusedVideoDiagnostics(stored, plan, async () => 'unknown')).toEqual([]);
  });
});
