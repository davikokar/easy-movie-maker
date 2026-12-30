import { describe, expect, it } from 'vitest';
import type { EditPlan, VideoMetadata } from '@moviemaker/core';
import type { WorkerMessage } from '@moviemaker/engine';
import type { CodecSupport, MediaCapabilities } from '@moviemaker/media';
import type { BrowserSupport } from '@moviemaker/platform/browser';

import {
  VIDEO_CODEC_UNSUPPORTED,
  composeCapabilityProfile,
  createCapabilityProfileSource,
  readDevice,
  refreshCapabilityProfile,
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

describe('createCapabilityProfileSource', () => {
  const renderer = { webgl2: true, maxTextureSize: 4096, renderer: 'r' };
  const device = { hardwareConcurrency: 1, deviceMemoryGiB: null, crossOriginIsolated: false };

  function source() {
    const logged: CapabilityProfile[] = [];
    const made = createCapabilityProfileSource({
      platform: () => platform,
      device: () => device,
      log: (_message, profile) => logged.push(profile),
    });
    return { made, logged };
  }

  it('composes the profile once both parts are given, in either order, and logs it once', async () => {
    for (const order of ['renderer first', 'media first'] as const) {
      const { made, logged } = source();
      if (order === 'renderer first') made.setRenderer(renderer);
      else made.setMedia(media);
      expect(logged).toEqual([]);
      if (order === 'renderer first') made.setMedia(media);
      else made.setRenderer(renderer);

      const profile = await made.profile;
      expect(profile).toEqual(composeCapabilityProfile({ renderer, media, platform, device }));
      expect(logged).toEqual([profile]);
    }
  });

  it('writes no global, and a later part changes nothing', async () => {
    const globalsBefore = Object.getOwnPropertyNames(globalThis);
    const { made, logged } = source();
    made.setRenderer(renderer);
    made.setMedia(media);
    const profile = await made.profile;
    made.setRenderer({ ...renderer, maxTextureSize: 8192 });
    made.setMedia({ ...media, maxDecoders: 4 });

    expect(Object.getOwnPropertyNames(globalThis)).toEqual(globalsBefore);
    expect(profile.renderer.maxTextureSize).toBe(4096);
    expect(profile.media.maxDecoders).toBe(2);
    expect(logged).toHaveLength(1);
  });
});

describe('refreshCapabilityProfile (RA4, RA5)', () => {
  const checkOf = (id: string) => ({ id, kind: 'video-decode' as const, codec: id });
  const mediaWith = (
    answers: Record<string, CodecSupport>,
    maxDecoders = 2,
  ): MediaCapabilities => ({
    webCodecs: { videoDecoder: true, videoEncoder: true, audioDecoder: true, audioEncoder: true },
    checks: Object.entries(answers).map(([id, support]) => ({ check: checkOf(id), support })),
    maxDecoders,
  });
  const profileOf = (answers: Record<string, CodecSupport>): CapabilityProfile => ({
    renderer: { webgl2: true, maxTextureSize: 4096, renderer: 'r' },
    media: mediaWith(answers),
    platform,
    device: { hardwareConcurrency: 1, deviceMemoryGiB: null, crossOriginIsolated: false },
  });
  const supportOf = (profile: CapabilityProfile | undefined): Record<string, CodecSupport> =>
    Object.fromEntries(
      profile?.media.checks.map(({ check, support }) => [check.id, support]) ?? [],
    );

  it('turns an unknown answer into the real one and keeps every other part', () => {
    const old = profileOf({ a: 'unknown', b: 'supported' });

    const refreshed = refreshCapabilityProfile(
      old,
      mediaWith({ a: 'unsupported', b: 'supported' }),
    );

    expect(supportOf(refreshed)).toEqual({ a: 'unsupported', b: 'supported' });
    expect(refreshed?.renderer).toEqual(old.renderer);
    expect(refreshed?.platform).toEqual(old.platform);
    expect(refreshed?.device).toEqual(old.device);
    expect(refreshed?.media.webCodecs).toEqual(old.media.webCodecs);
    expect(refreshed?.media.checks.map(({ check }) => check)).toEqual(
      old.media.checks.map(({ check }) => check),
    );
  });

  it('never replaces a real answer by unknown, and takes a new real answer', () => {
    const old = profileOf({ a: 'supported', b: 'unsupported', c: 'unknown' });

    const refreshed = refreshCapabilityProfile(
      old,
      mediaWith({ a: 'unknown', b: 'supported', c: 'unknown' }),
    );

    expect(supportOf(refreshed)).toEqual({ a: 'supported', b: 'supported', c: 'unknown' });
  });

  it('keeps the old media parts that the fresh capabilities also carry', () => {
    const old = profileOf({ a: 'unknown' });

    const refreshed = refreshCapabilityProfile(old, mediaWith({ a: 'supported' }, 8));

    expect(refreshed?.media.maxDecoders).toBe(2);
  });

  it('does not change the old profile', () => {
    const old = profileOf({ a: 'unknown', b: 'supported' });
    const before = structuredClone(old);

    refreshCapabilityProfile(old, mediaWith({ a: 'supported', b: 'unsupported' }));

    expect(old).toEqual(before);
  });

  it.each([
    ['the same answers', { a: 'supported', b: 'unknown' }],
    ['only unknown answers', { a: 'unknown', b: 'unknown' }],
    ['checks the profile does not hold', { z: 'supported' }],
    ['no checks', {}],
  ] as const)('answers undefined, so nothing is written, for %s', (_label, fresh) => {
    const old = profileOf({ a: 'supported', b: 'unknown' });

    expect(refreshCapabilityProfile(old, mediaWith({ ...fresh }))).toBeUndefined();
  });

  it('logs nothing', () => {
    const logged: unknown[] = [];
    const originals = { info: console.info, log: console.log, warn: console.warn };
    console.info = console.log = console.warn = (...args: unknown[]) => void logged.push(args);
    try {
      refreshCapabilityProfile(profileOf({ a: 'unknown' }), mediaWith({ a: 'supported' }));
    } finally {
      Object.assign(console, originals);
    }

    expect(logged).toEqual([]);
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
