// Written by apps/playground/src/media-fixtures/generate.ts (`pnpm fixtures:media`); only tests import it.
import { videoH264Aac } from './video-h264-aac.fixture';
import { videoH264 } from './video-h264.fixture';
import { videoRotated90 } from './video-rotated-90.fixture';
import { videoMirrored } from './video-mirrored.fixture';
import { videoH264Aac660hz } from './video-h264-aac-660hz.fixture';
import { audioAac } from './audio-aac.fixture';
import { audioAacStereo20s } from './audio-aac-stereo-20s.fixture';
import { photoOrientation1 } from './photo-orientation-1.fixture';
import { photoOrientation2 } from './photo-orientation-2.fixture';
import { photoOrientation3 } from './photo-orientation-3.fixture';
import { photoOrientation4 } from './photo-orientation-4.fixture';
import { photoOrientation5 } from './photo-orientation-5.fixture';
import { photoOrientation6 } from './photo-orientation-6.fixture';
import { photoOrientation7 } from './photo-orientation-7.fixture';
import { photoOrientation8 } from './photo-orientation-8.fixture';
import { photoNoExif } from './photo-no-exif.fixture';
import { photoPng } from './photo-png.fixture';

/** One generated medium; `made` lists what the generator was asked to make. */
export interface FixtureMedia {
  readonly name: string;
  readonly made: Readonly<Record<string, string | number | boolean>>;
  readonly base64: string;
}

export const FIXTURE_MEDIA: readonly FixtureMedia[] = [
  videoH264Aac,
  videoH264,
  videoRotated90,
  videoMirrored,
  videoH264Aac660hz,
  audioAac,
  audioAacStereo20s,
  photoOrientation1,
  photoOrientation2,
  photoOrientation3,
  photoOrientation4,
  photoOrientation5,
  photoOrientation6,
  photoOrientation7,
  photoOrientation8,
  photoNoExif,
  photoPng,
];

export function fixtureBytes(fixture: FixtureMedia): Uint8Array {
  return Uint8Array.from(atob(fixture.base64), (character) => character.charCodeAt(0));
}
