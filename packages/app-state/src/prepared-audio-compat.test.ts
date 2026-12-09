import type {
  PreparedAudio,
  PreparedAudioFailure,
  PreparedAudioResult,
  PreparedAudioSource,
} from '@moviemaker/audio';
import type {
  MediaPreparedAudio,
  MediaPreparedAudioFailure,
  MediaPreparedAudioResult,
  MediaPreparedAudioSource,
} from '@moviemaker/media';
import { describe, expectTypeOf, it } from 'vitest';

// `tsc -b` fails this file when `media`'s and `audio`'s shapes diverge: a method's parameter is
// checked bivariantly, so the source alone proves nothing and each shape is checked both ways.
describe('media and audio prepared audio shapes', () => {
  it('lets a media prepared audio source stand in for the audio package’s source', () => {
    expectTypeOf<MediaPreparedAudioSource>().toExtend<PreparedAudioSource>();
  });

  it('has prepared audio that is assignable each way', () => {
    expectTypeOf<MediaPreparedAudio>().toExtend<PreparedAudio>();
    expectTypeOf<PreparedAudio>().toExtend<MediaPreparedAudio>();
  });

  it('has failures that are assignable each way', () => {
    expectTypeOf<MediaPreparedAudioFailure>().toExtend<PreparedAudioFailure>();
    expectTypeOf<PreparedAudioFailure>().toExtend<MediaPreparedAudioFailure>();
  });

  it('has results that are assignable each way', () => {
    expectTypeOf<MediaPreparedAudioResult<MediaPreparedAudio>>().toExtend<
      PreparedAudioResult<PreparedAudio>
    >();
    expectTypeOf<PreparedAudioResult<PreparedAudio>>().toExtend<
      MediaPreparedAudioResult<MediaPreparedAudio>
    >();
    expectTypeOf<MediaPreparedAudioResult<number>>().toExtend<PreparedAudioResult<number>>();
    expectTypeOf<PreparedAudioResult<number>>().toExtend<MediaPreparedAudioResult<number>>();
  });

  it('has failure codes that are equal', () => {
    expectTypeOf<MediaPreparedAudioFailure['code']>().toEqualTypeOf<PreparedAudioFailure['code']>();
  });
});
