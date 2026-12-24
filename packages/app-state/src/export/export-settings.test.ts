import { frameTime } from '@moviemaker/core';
import type { FrameRate } from '@moviemaker/core';
import { CAPABILITY_CHECKS } from '@moviemaker/media';
import { describe, expect, it } from 'vitest';

import {
  EXPORT_SETTINGS_1080P,
  exportFrameCount,
  exportSize,
  exportSoundFrames,
} from './export-settings';

const BOX = EXPORT_SETTINGS_1080P.box;

function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0;
    return state / 2 ** 32;
  };
}

describe('exportSize (SZ2)', () => {
  it.each([
    ['16:9', 16, 9, 1920, 1080],
    ['4:3', 4, 3, 1440, 1080],
    ['1:1', 1, 1, 1080, 1080],
    ['9:16', 9, 16, 1080, 1920],
    ['21:9', 21, 9, 1920, 822],
  ])('gives %s in a 1920 × 1080 box %i:%i as %i × %i', (_label, w, h, width, height) => {
    expect(exportSize({ w, h }, BOX)).toEqual({ width, height });
  });

  it('keeps 100:1 at least 2 high and inside the box', () => {
    expect(exportSize({ w: 100, h: 1 }, BOX)).toEqual({ width: 1920, height: 20 });
    expect(exportSize({ w: 1_000_000, h: 1 }, BOX)).toEqual({ width: 1920, height: 2 });
  });

  it('keeps 1:100 at least 2 wide and inside the turned box', () => {
    expect(exportSize({ w: 1, h: 100 }, BOX)).toEqual({ width: 20, height: 1920 });
    expect(exportSize({ w: 1, h: 1_000_000 }, BOX)).toEqual({ width: 2, height: 1920 });
  });

  it('gives even sides inside the box, one of them the box’s, over 1000 seeded proportions', () => {
    const next = seeded(7);
    const wrong: string[] = [];
    for (let i = 0; i < 1000; i += 1) {
      const w = 1 + Math.floor(next() * 5000);
      const h = 1 + Math.floor(next() * 5000);
      const box = h > w ? { width: BOX.height, height: BOX.width } : BOX;
      const size = exportSize({ w, h }, BOX);
      const even = size.width % 2 === 0 && size.height % 2 === 0;
      const inside =
        size.width >= 2 && size.height >= 2 && size.width <= box.width && size.height <= box.height;
      const oneIsBoxes = size.width === box.width || size.height === box.height;
      if (!even || !inside || !oneIsBoxes) wrong.push(`${w}:${h} -> ${size.width}x${size.height}`);
    }
    expect(wrong).toEqual([]);
  });
});

describe('exportFrameCount (SZ3)', () => {
  const rate30: FrameRate = { num: 30, den: 1 };

  it.each([
    ['2 s', 2_000_000, 60],
    ['2.01 s', 2_010_000, 61],
    ['1 µs', 1, 1],
  ])('gives %s at 30 fps as %i frames', (_label, duration, frames) => {
    expect(exportFrameCount(duration, rate30)).toBe(frames);
  });

  it.each([
    ['exactly frameTime(n)', 0],
    ['one microsecond less', -1],
    ['one microsecond more', 1],
  ])('gives %s as the smallest n with frameTime(n) at least the duration', (_label, offset) => {
    const rate: FrameRate = { num: 30_000, den: 1_001 };
    const duration = frameTime(1_234, rate) + offset;
    const frames = exportFrameCount(duration, rate);
    expect(frameTime(frames, rate)).toBeGreaterThanOrEqual(duration);
    expect(frameTime(frames - 1, rate)).toBeLessThan(duration);
  });

  it('is the smallest n over 1000 seeded durations at 30 and 30 000/1001', () => {
    const next = seeded(11);
    const wrong: string[] = [];
    for (const rate of [rate30, { num: 30_000, den: 1_001 }]) {
      for (let i = 0; i < 500; i += 1) {
        const duration = 1 + Math.floor(next() * 3_600_000_000);
        const frames = exportFrameCount(duration, rate);
        const smallest =
          frames >= 1 &&
          frameTime(frames, rate) >= duration &&
          (frames === 1 || frameTime(frames - 1, rate) < duration);
        if (!smallest) wrong.push(`${rate.num}/${rate.den} ${duration} -> ${frames}`);
      }
    }
    expect(wrong).toEqual([]);
  });
});

describe('exportSoundFrames (SZ5)', () => {
  function expected(duration: number): number {
    const scaled = BigInt(duration) * 48_000n;
    return Number(scaled / 1_000_000n + (scaled % 1_000_000n === 0n ? 0n : 1n));
  }

  it.each([
    ['1 µs', 1, 1],
    ['1 s', 1_000_000, 48_000],
    ['2.01 s', 2_010_000, 96_480],
  ])('gives %s as %i stereo frames', (_label, duration, frames) => {
    expect(exportSoundFrames(duration)).toBe(frames);
  });

  it('is exact for the longest duration a project can have, where a double product is not', () => {
    const longest = Number.MAX_SAFE_INTEGER;
    expect(exportSoundFrames(longest)).toBe(expected(longest));
    expect(exportSoundFrames(longest - 1)).toBe(expected(longest - 1));
  });
});

describe('EXPORT_SETTINGS_1080P (SZ7)', () => {
  function check(id: string) {
    const found = CAPABILITY_CHECKS.find((candidate) => candidate.id === id);
    if (found === undefined) throw new Error(`no check ${id}`);
    return found;
  }

  it('has the video of the media check encode-h264-1080p, field by field', () => {
    const video = check('encode-h264-1080p');
    expect({
      codec: EXPORT_SETTINGS_1080P.video.codecString,
      width: EXPORT_SETTINGS_1080P.box.width,
      height: EXPORT_SETTINGS_1080P.box.height,
      framerate: EXPORT_SETTINGS_1080P.frameRate.num / EXPORT_SETTINGS_1080P.frameRate.den,
      bitrate: EXPORT_SETTINGS_1080P.video.bitrate,
    }).toEqual({
      codec: video.codec,
      width: video.width,
      height: video.height,
      framerate: video.framerate,
      bitrate: video.bitrate,
    });
  });

  it('has the sound of the media check encode-aac, field by field', () => {
    const audio = check('encode-aac');
    expect({
      codec: EXPORT_SETTINGS_1080P.audio.codecString,
      bitrate: EXPORT_SETTINGS_1080P.audio.bitrate,
      sampleRate: 48_000,
      channels: 2,
    }).toEqual({
      codec: audio.codec,
      bitrate: audio.bitrate,
      sampleRate: audio.sampleRate,
      channels: audio.channels,
    });
  });
});
