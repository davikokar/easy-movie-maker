import { describe, expect, it } from 'vitest';

import { baseNameFrom, unusedName } from './file-names';

describe('baseNameFrom', () => {
  it.each([
    ['plain words', 'My Holiday 2026', 'my-holiday-2026'],
    ['punctuation and runs of spaces', '  Trip!!  to   Rome?  ', 'trip-to-rome'],
    ['the extension of its own kind', 'Movie.MP4', 'movie'],
    ['another extension kept as words', 'movie.mov', 'movie-mov'],
    ['a path', '../../etc/passwd', 'etc-passwd'],
    ['a backslash path', 'C:\\Users\\me\\film', 'c-users-me-film'],
    ['accents', 'Café Crème', 'cafe-creme'],
    ['underscores', '_draft_1', '_draft_1'],
    ['NUL and control characters', 'a\0b\nc', 'a-b-c'],
  ])('turns %s into a valid base', (_label, suggested, expected) => {
    expect(baseNameFrom(suggested, 'mp4', 'fallback')).toBe(expected);
  });

  it.each([
    ['the empty text', ''],
    ['only punctuation', '!!! ...'],
    ['only the extension', '.mp4'],
    ['a script with no ASCII letters', '日本語'],
  ])('gives the fallback for %s', (_label, suggested) => {
    expect(baseNameFrom(suggested, 'mp4', 'fallback')).toBe('fallback');
  });

  it('cuts a long text to 100 characters without a trailing dash', () => {
    const base = baseNameFrom(`${'a'.repeat(99)} b${'c'.repeat(50)}`, 'mp4', 'fallback');

    expect(base).toBe('a'.repeat(99));
  });
});

describe('unusedName', () => {
  it('gives the plain name when it is free', () => {
    expect(unusedName('movie', 'mp4', new Set(['other.mp4']))).toBe('movie.mp4');
  });

  it('counts up from 2 past the names taken', () => {
    expect(unusedName('movie', 'mp4', new Set(['movie.mp4']))).toBe('movie-2.mp4');
    expect(unusedName('movie', 'mp4', new Set(['movie.mp4', 'movie-2.mp4']))).toBe('movie-3.mp4');
  });

  it('keeps a gap that is free', () => {
    expect(unusedName('movie', 'mp4', new Set(['movie.mp4', 'movie-3.mp4']))).toBe('movie-2.mp4');
  });
});
