import { describe, expect, it } from 'vitest';

import { FIXTURE_MEDIA, fixtureBytes } from './index';

const MAX_MODULE_CHARACTERS = 990_000;
const MAX_TOTAL_CHARACTERS = 4_950_000;

const EXPECTED_NAMES = [
  'video-h264-aac',
  'video-h264',
  'video-rotated-90',
  'video-mirrored',
  'audio-aac',
  'photo-orientation-1',
  'photo-orientation-2',
  'photo-orientation-3',
  'photo-orientation-4',
  'photo-orientation-5',
  'photo-orientation-6',
  'photo-orientation-7',
  'photo-orientation-8',
  'photo-no-exif',
  'photo-png',
];

const startsWith = (bytes: Uint8Array, prefix: readonly number[], at = 0): boolean =>
  prefix.every((value, index) => bytes[at + index] === value);

describe('fixture media registry', () => {
  it('lists every fixture once, in the generator order', () => {
    expect(FIXTURE_MEDIA.map((fixture) => fixture.name)).toEqual(EXPECTED_NAMES);
  });

  it('uses unique kebab-case names', () => {
    const names = FIXTURE_MEDIA.map((fixture) => fixture.name);
    expect(new Set(names).size).toBe(names.length);
    for (const name of names) expect(name).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it('holds canonical base64 that decodes', () => {
    for (const fixture of FIXTURE_MEDIA) {
      expect(fixtureBytes(fixture).length, fixture.name).toBeGreaterThan(0);
      expect(btoa(String.fromCharCode(...fixtureBytes(fixture))), fixture.name).toBe(
        fixture.base64,
      );
    }
  });

  it('stays within the size budget', () => {
    let total = 0;
    for (const fixture of FIXTURE_MEDIA) {
      expect(fixture.base64.length, fixture.name).toBeLessThanOrEqual(MAX_MODULE_CHARACTERS);
      total += fixture.base64.length;
    }
    expect(total).toBeLessThanOrEqual(MAX_TOTAL_CHARACTERS);
  });

  it('holds a file of the kind it says', () => {
    const MP4_FTYP = [0x66, 0x74, 0x79, 0x70];
    for (const fixture of FIXTURE_MEDIA) {
      const bytes = fixtureBytes(fixture);
      if (fixture.made['container'] === 'mp4') {
        expect(startsWith(bytes, MP4_FTYP, 4), fixture.name).toBe(true);
      } else if (fixture.made['format'] === 'jpeg') {
        expect(startsWith(bytes, [0xff, 0xd8]), fixture.name).toBe(true);
      } else {
        expect(startsWith(bytes, [0x89, 0x50, 0x4e, 0x47]), fixture.name).toBe(true);
      }
    }
  });

  it('puts the asked Orientation straight after SOI of each oriented photo', () => {
    for (const fixture of FIXTURE_MEDIA) {
      const orientation = fixture.made['orientation'];
      if (typeof orientation !== 'number') continue;
      const bytes = fixtureBytes(fixture);
      const little = fixture.made['byteOrder'] === 'little';
      expect(startsWith(bytes, [0xff, 0xd8, 0xff, 0xe1]), fixture.name).toBe(true);
      // SOI, marker and length, "Exif\0\0", the TIFF header (8 bytes), the entry count, then the entry's tag, type, count.
      const value = 2 + 4 + 6 + 8 + 2 + 8;
      const asked = little
        ? (bytes[value] ?? 0) + 256 * (bytes[value + 1] ?? 0)
        : 256 * (bytes[value] ?? 0) + (bytes[value + 1] ?? 0);
      expect(asked, fixture.name).toBe(orientation);
    }
  });

  it('holds no embedded ICC profile, which would be third-party material', () => {
    const contains = (bytes: Uint8Array, text: string): boolean =>
      new TextDecoder('latin1').decode(bytes).includes(text);
    for (const fixture of FIXTURE_MEDIA) {
      const bytes = fixtureBytes(fixture);
      expect(contains(bytes, 'ICC_PROFILE\0'), fixture.name).toBe(false);
      expect(contains(bytes, 'iCCP'), fixture.name).toBe(false);
    }
  });

  it('gives the photo without Orientation no APP1 segment', () => {
    const fixture = FIXTURE_MEDIA.find((candidate) => candidate.name === 'photo-no-exif');
    expect(fixture).toBeDefined();
    if (fixture === undefined) return;
    const bytes = fixtureBytes(fixture);
    expect(bytes[2]).toBe(0xff);
    expect(bytes[3]).not.toBe(0xe1);
  });
});
