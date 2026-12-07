import { describe, expect, it } from 'vitest';

import { orientationSegment, withOrientation, withoutIccProfile } from './exif';

describe('orientationSegment', () => {
  it('writes a little-endian Orientation entry', () => {
    // prettier-ignore
    expect([...orientationSegment(3, 'little')]).toEqual([
      0xff, 0xe1, 0x00, 0x22, 0x45, 0x78, 0x69, 0x66, 0x00, 0x00,
      0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00,
      0x01, 0x00, 0x12, 0x01, 0x03, 0x00, 0x01, 0x00, 0x00, 0x00, 0x03, 0x00, 0x00, 0x00,
      0x00, 0x00, 0x00, 0x00,
    ]);
  });

  it('writes a big-endian Orientation entry', () => {
    // prettier-ignore
    expect([...orientationSegment(6, 'big')]).toEqual([
      0xff, 0xe1, 0x00, 0x22, 0x45, 0x78, 0x69, 0x66, 0x00, 0x00,
      0x4d, 0x4d, 0x00, 0x2a, 0x00, 0x00, 0x00, 0x08,
      0x00, 0x01, 0x01, 0x12, 0x00, 0x03, 0x00, 0x00, 0x00, 0x01, 0x00, 0x06, 0x00, 0x00,
      0x00, 0x00, 0x00, 0x00,
    ]);
  });
});

describe('withOrientation', () => {
  it('inserts the segment straight after SOI and keeps the rest', () => {
    const jpeg = Uint8Array.of(0xff, 0xd8, 0xff, 0xe0, 0x00, 0x02, 0xff, 0xd9);
    const segment = orientationSegment(8, 'big');
    const result = withOrientation(jpeg, 8, 'big');
    expect([...result.subarray(0, 2)]).toEqual([0xff, 0xd8]);
    expect([...result.subarray(2, 2 + segment.length)]).toEqual([...segment]);
    expect([...result.subarray(2 + segment.length)]).toEqual([0xff, 0xe0, 0x00, 0x02, 0xff, 0xd9]);
  });

  it('refuses bytes that do not start with SOI', () => {
    expect(() => withOrientation(Uint8Array.of(0x89, 0x50), 1, 'little')).toThrow('no SOI');
  });
});

describe('withoutIccProfile', () => {
  const icc = [
    0xff,
    0xe2,
    0x00,
    0x10,
    ...'ICC_PROFILE'.split('').map((c) => c.charCodeAt(0)),
    0x00,
    0x01,
    0x01,
  ];
  const otherApp2 = [0xff, 0xe2, 0x00, 0x08, 0x4d, 0x50, 0x46, 0x00, 0x01, 0x02];
  const jfif = [0xff, 0xe0, 0x00, 0x04, 0x01, 0x02];
  const scan = [0xff, 0xda, 0x00, 0x04, 0xff, 0xe2, 0xff, 0xd9];

  it('removes the ICC_PROFILE segment and keeps every other segment and the scan', () => {
    const jpeg = Uint8Array.of(0xff, 0xd8, ...jfif, ...icc, ...otherApp2, ...scan);
    expect([...withoutIccProfile(jpeg)]).toEqual([0xff, 0xd8, ...jfif, ...otherApp2, ...scan]);
  });

  it('removes several ICC_PROFILE segments', () => {
    const jpeg = Uint8Array.of(0xff, 0xd8, ...icc, ...icc, ...scan);
    expect([...withoutIccProfile(jpeg)]).toEqual([0xff, 0xd8, ...scan]);
  });

  it('leaves a JPEG without a profile as it is', () => {
    const jpeg = Uint8Array.of(0xff, 0xd8, ...jfif, ...scan);
    expect([...withoutIccProfile(jpeg)]).toEqual([...jpeg]);
  });

  it('refuses bytes that do not start with SOI or a segment that runs past the end', () => {
    expect(() => withoutIccProfile(Uint8Array.of(0x89, 0x50))).toThrow('no SOI');
    expect(() => withoutIccProfile(Uint8Array.of(0xff, 0xd8, 0xff, 0xe2, 0x00, 0x20))).toThrow(
      'past the end',
    );
  });
});
