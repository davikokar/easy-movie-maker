import { describe, expect, it } from 'vitest';

import type { MediaFailure, MediaResult, ProbeDiagnostic, ProbedAsset } from './index';
import { fromPlatformFailure, mediaFailed, mediaOk } from './result';

describe('mediaOk', () => {
  it('wraps a value in an ok result', () => {
    const result: MediaResult<number> = mediaOk(7);

    expect(result).toEqual({ ok: true, value: 7 });
  });
});

describe('mediaFailed', () => {
  it.each(['aborted', 'unsupported-media', 'invalid-media'] as const)(
    'makes a %s failure with the message and no readFailure',
    (code) => {
      const result = mediaFailed(code, 'why');

      expect(result).toEqual({ ok: false, failure: { code, message: 'why' } });
      expect(Object.hasOwn(failureOf(result), 'readFailure')).toBe(false);
    },
  );
});

describe('fromPlatformFailure', () => {
  it('turns an aborted failure into aborted, without a readFailure', () => {
    const result = fromPlatformFailure({ code: 'aborted', message: 'stopped' });

    expect(result).toEqual({ ok: false, failure: { code: 'aborted', message: 'stopped' } });
  });

  it.each([
    'not-found',
    'permission-denied',
    'cancelled',
    'unsupported',
    'changed',
    'too-large',
    'no-space',
    'io-error',
  ] as const)('carries a %s failure whole as read-failed', (code) => {
    const platformFailure = { code, message: `a ${code} failure` };

    const result = fromPlatformFailure(platformFailure);

    expect(result).toEqual({
      ok: false,
      failure: { code: 'read-failed', message: `a ${code} failure`, readFailure: platformFailure },
    });
  });
});

describe('the result model', () => {
  it('survives structuredClone with its diagnostics in the order found', () => {
    const diagnostics: ProbeDiagnostic[] = [
      { code: 'video-flip-dropped', message: 'mirrored' },
      { code: 'video-audio-track-ignored', message: 'no codec name' },
    ];
    const probed: ProbedAsset = {
      fingerprint: `fp1-3-${'0'.repeat(64)}`,
      size: 3,
      media: {
        kind: 'photo',
        metadata: { mimeType: 'image/png', width: 2, height: 3, orientation: 1 },
      },
      diagnostics,
    };
    const result: MediaResult<ProbedAsset> = mediaOk(probed);

    const cloned = structuredClone(result);

    expect(cloned).toEqual(result);
    expect(cloned.ok && cloned.value.diagnostics.map((diagnostic) => diagnostic.code)).toEqual([
      'video-flip-dropped',
      'video-audio-track-ignored',
    ]);
  });
});

function failureOf(result: MediaResult<unknown>): MediaFailure {
  if (result.ok) throw new Error('expected a failure');
  return result.failure;
}
