import { describe, expect, it } from 'vitest';

import * as audio from './index';
import type {
  PreparedAudio,
  PreparedAudioFailure,
  PreparedAudioFailureCode,
  PreparedAudioResult,
  PreparedAudioSource,
} from './index';

describe('audio entry point', () => {
  it('exposes its package name', () => {
    const name = audio.PACKAGE_NAME;

    expect(name).toBe('@moviemaker/audio');
  });

  it('exports its package name and the mix format, besides its types', () => {
    expect(Object.keys(audio).sort()).toEqual(['MIX_CHANNELS', 'MIX_SAMPLE_RATE', 'PACKAGE_NAME']);
  });

  it('mixes at 48 000 Hz in stereo', () => {
    expect([audio.MIX_SAMPLE_RATE, audio.MIX_CHANNELS]).toEqual([48_000, 2]);
  });

  it('exports the prepared audio types: a source opens a reader that reads into a buffer', async () => {
    const code: PreparedAudioFailureCode = 'not-prepared';
    const failure: PreparedAudioFailure = { code, message: 'no file' };
    const missing: PreparedAudioResult<PreparedAudio> = { ok: false, failure };
    const source: PreparedAudioSource = { open: () => Promise.resolve(missing) };

    const result = await source.open('fp1-abc');

    expect(result).toEqual({ ok: false, failure: { code: 'not-prepared', message: 'no file' } });
  });
});
