import { describe, expect, it } from 'vitest';

import { checkRange, checkStoreName, PlatformUsageError } from './index';

function rejectedWith(code: PlatformUsageError['code']): unknown {
  return expect.objectContaining({ name: 'PlatformUsageError', code });
}

const segment = (length: number): string => 'a'.repeat(length);

describe('checkStoreName', () => {
  it.each([
    ['a fingerprint', 'fp1-0123456789abcdef'],
    ['a plain name', 'movie.mp4'],
    ['a nested name', 'thumbs/ab/cd/frame_1-2.png'],
    ['8 segments', 'a/b/c/d/e/f/g/h'],
    ['a 128-character segment', segment(128)],
    ['a leading underscore or digit', '_0/9-x'],
  ])('accepts %s', (_label, name) => {
    expect(() => checkStoreName(name)).not.toThrow();
  });

  it.each([
    ['the empty name', ''],
    ['a dot segment', '.'],
    ['a dot-dot segment', '../x'],
    ['a nested dot-dot', 'a/../x'],
    ['a leading dot', '.hidden'],
    ['upper case', 'Movie.mp4'],
    ['a backslash', 'a\\b'],
    ['an encoded dot-dot', '%2e%2e/x'],
    ['an empty segment', 'a//b'],
    ['a leading slash', '/a'],
    ['a trailing slash', 'a/'],
    ['NUL', 'a\0b'],
    ['a space', 'a b'],
    ['a trailing newline', 'a\n'],
    ['9 segments', 'a/b/c/d/e/f/g/h/i'],
    ['a 129-character segment', segment(129)],
  ])('rejects %s as invalid-name', (_label, name) => {
    expect(() => checkStoreName(name)).toThrow(rejectedWith('invalid-name'));
  });
});

describe('checkRange', () => {
  it.each([
    ['an empty range at the start of an empty file', 0, 0, 0],
    ['an empty range at the end', 10, 10, 10],
    ['the whole file', 0, 10, 10],
    ['a middle range', 3, 7, 10],
    ['the largest safe size', 0, Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER],
  ])('accepts %s', (_label, start, end, size) => {
    expect(() => checkRange(start, end, size)).not.toThrow();
  });

  it.each([
    ['a negative start', -1, 5, 10],
    ['a negative end', 0, -1, 10],
    ['a fractional start', 0.5, 5, 10],
    ['a fractional end', 0, 5.5, 10],
    ['NaN as the start', Number.NaN, 5, 10],
    ['NaN as the end', 0, Number.NaN, 10],
    ['an infinite end', 0, Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY],
    ['an end beyond the size', 0, 11, 10],
    ['a start after the end', 6, 5, 10],
    ['a start beyond the size', 11, 11, 10],
    ['an unsafe end', 0, Number.MAX_SAFE_INTEGER + 1, Number.MAX_SAFE_INTEGER + 1],
    ['a fractional size', 0, 1, 1.5],
    ['a negative size', 0, 0, -1],
  ])('rejects %s as invalid-range', (_label, start, end, size) => {
    expect(() => checkRange(start, end, size)).toThrow(rejectedWith('invalid-range'));
  });
});
