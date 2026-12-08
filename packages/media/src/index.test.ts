import { describe, expect, it } from 'vitest';

import * as media from './index';

describe('media entry point', () => {
  it('exposes its package name', () => {
    const name = media.PACKAGE_NAME;

    expect(name).toBe('@moviemaker/media');
  });

  it('exports the probe, the frame source and its tuning, and the capability checks, besides its package name: the rest is types only', () => {
    expect(Object.keys(media).sort()).toEqual([
      'CAPABILITY_CHECKS',
      'DEFAULT_MAX_DECODERS',
      'FRAME_SOURCE_TUNING',
      'PACKAGE_NAME',
      'checkVideoDecode',
      'createMediaFrameSource',
      'probeAsset',
      'probeMediaCapabilities',
    ]);
  });

  it('keeps the frame source defaults: 2 decoders and a 10 s request timeout', () => {
    expect([media.DEFAULT_MAX_DECODERS, media.FRAME_SOURCE_TUNING.requestTimeoutMs]).toEqual([
      2, 10_000,
    ]);
  });
});
