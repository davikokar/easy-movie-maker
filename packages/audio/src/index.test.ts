import { describe, expect, it } from 'vitest';

import * as audio from './index';
import type {
  AudioMixer,
  MixFeed,
  MixFeedIssue,
  MixFeedIssueCode,
  MixFeedOptions,
  MixFillResult,
  MixPlan,
  MixSource,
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

  it('exports its package name, the mix format, the mixer, and the feed, besides its types', () => {
    expect(Object.keys(audio).sort()).toEqual([
      'MIX_CHANNELS',
      'MIX_SAMPLE_RATE',
      'PACKAGE_NAME',
      'createAudioMixer',
      'createMixFeed',
    ]);
  });

  it('mixes at 48 000 Hz in stereo', () => {
    expect([audio.MIX_SAMPLE_RATE, audio.MIX_CHANNELS]).toEqual([48_000, 2]);
  });

  it('exports the prepared audio types: a source whose file is not prepared fails to open', async () => {
    const code: PreparedAudioFailureCode = 'not-prepared';
    const failure: PreparedAudioFailure = { code, message: 'no file' };
    const missing: PreparedAudioResult<PreparedAudio> = { ok: false, failure };
    const source: PreparedAudioSource = { open: () => Promise.resolve(missing) };

    const result = await source.open('fp1-abc');

    expect(result).toEqual({ ok: false, failure: { code: 'not-prepared', message: 'no file' } });
  });

  it('exports the mixer types: a mixer over a source with no frames to give counts them missing', () => {
    const plan: MixPlan = { audio: [] };
    const source: MixSource = { pull: () => 0 };
    const mixer: AudioMixer = audio.createAudioMixer();
    const into = new Float32Array(8).fill(1);

    const missing = mixer.mix(plan, 0, 4, into, source);

    expect([missing, Array.from(into)]).toEqual([0, [0, 0, 0, 0, 0, 0, 0, 0]]);
  });

  it('exports the feed types: a feed over a source that never opens fills a plan with no segments', async () => {
    const options: MixFeedOptions = { maxFrames: 100 };
    const source: PreparedAudioSource = {
      open: () => Promise.reject(new Error('a plan with no segments opens nothing')),
    };
    const feed: MixFeed = audio.createMixFeed(source, options);
    const code: MixFeedIssueCode = 'io-error';
    const issue: MixFeedIssue = { code, fingerprint: 'fp1-abc', message: 'unused' };

    const result: MixFillResult = await feed.fill({ audio: [] }, 0, 100);

    expect([issue.code, result]).toEqual(['io-error', { aborted: false, issues: [] }]);
  });
});
