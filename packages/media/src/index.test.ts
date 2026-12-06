import { describe, expect, it } from 'vitest';

import * as media from './index';

describe('media entry point', () => {
  it('exposes its package name', () => {
    const name = media.PACKAGE_NAME;

    expect(name).toBe('@moviemaker/media');
  });

  it('exports only probeAsset besides its package name: the result model is types only', () => {
    expect(Object.keys(media)).toEqual(['PACKAGE_NAME', 'probeAsset']);
  });
});
