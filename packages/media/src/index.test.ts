import { describe, expect, it } from 'vitest';

import * as media from './index';

describe('media entry point', () => {
  it('exposes its package name', () => {
    const name = media.PACKAGE_NAME;

    expect(name).toBe('@moviemaker/media');
  });

  it('exports the probe, the frame source and its tuning, the capability checks, the job client and worker, the prepared-audio reader, and the movie writer, besides its package name: the rest is types only', () => {
    expect(Object.keys(media).sort()).toEqual([
      'CAPABILITY_CHECKS',
      'DEFAULT_MAX_DECODERS',
      'FRAME_SOURCE_TUNING',
      'MEDIA_JOB_DEFAULTS',
      'PACKAGE_NAME',
      'checkVideoDecode',
      'createMediaFrameSource',
      'createMediaJobClient',
      'createMovieWriter',
      'createPreparedAudioSource',
      'probeAsset',
      'probeMediaCapabilities',
      'startMediaJobWorker',
    ]);
  });

  it('keeps the job defaults: 2 jobs at once, a 512 MiB cache, 30 s and 15 s timeouts, a 2 GiB prepared-audio cache with a 10 minute timeout, and 10 000 live jobs', () => {
    expect(media.MEDIA_JOB_DEFAULTS).toEqual({
      concurrency: 2,
      cacheBudgetBytes: 512 * 1024 * 1024,
      probeTimeoutMs: 30_000,
      thumbnailTimeoutMs: 15_000,
      preparedAudioBudgetBytes: 2_147_483_648,
      preparedAudioTimeoutMs: 600_000,
      maxLiveJobs: 10_000,
    });
  });

  it('keeps the frame source defaults: 2 decoders and a 10 s request timeout', () => {
    expect([media.DEFAULT_MAX_DECODERS, media.FRAME_SOURCE_TUNING.requestTimeoutMs]).toEqual([
      2, 10_000,
    ]);
  });
});
