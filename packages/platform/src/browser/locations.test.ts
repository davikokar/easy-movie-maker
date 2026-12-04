import { describe, expect, it } from 'vitest';

import { PlatformUsageError } from '../index';
import { OPFS_FOLDERS, opfsLocation, parseLocation } from './locations';

const refusedCodes = (location: string) => {
  const parsed = parseLocation(location);
  return parsed.kind === 'refused' ? parsed.failure.code : parsed.kind;
};

describe('opfsLocation', () => {
  it.each(OPFS_FOLDERS)('gives opfs:%s/<name> for a valid name', (folder) => {
    expect(opfsLocation(folder, 'a/b/c.bin')).toBe(`opfs:${folder}/a/b/c.bin`);
  });

  it.each([
    ['the empty name', ''],
    ['a dot-dot segment', 'a/../b'],
    ['a leading dot', '.tmp/x'],
    ['upper case', 'Movie.mp4'],
    ['a backslash', 'a\\b'],
  ])('throws invalid-name for %s', (_label, name) => {
    expect(() => opfsLocation('data', name)).toThrow(
      expect.objectContaining({ name: PlatformUsageError.name, code: 'invalid-name' }),
    );
  });
});

describe('parseLocation', () => {
  it.each(OPFS_FOLDERS)('reads opfs:%s/<name> back as a stored file', (folder) => {
    expect(parseLocation(`opfs:${folder}/fp1-0123abcd`)).toEqual({
      kind: 'opfs',
      folder,
      name: 'fp1-0123abcd',
    });
  });

  it('reads a nested stored name whole', () => {
    expect(parseLocation('opfs:cache/thumbs/a/b.bin')).toEqual({
      kind: 'opfs',
      folder: 'cache',
      name: 'thumbs/a/b.bin',
    });
  });

  it.each(['/index.html', '/assets/app-1a2b3c.js', '/a%20b/c.mp4', '/dir/file.name.mp4'])(
    'serves the same-origin path %s over HTTP',
    (path) => {
      expect(parseLocation(path)).toEqual({ kind: 'http', path });
    },
  );

  it.each([
    ['another scheme', 'https://elsewhere.invalid/secret.bin'],
    ['file:', 'file:///etc/passwd'],
    ['a protocol-relative URL', '//elsewhere.invalid/secret.bin'],
    ['a Windows drive path', 'C:/Users/x/movie.mp4'],
    ['a relative path', 'a/b.mp4'],
    ['the empty string', ''],
    ['a lone slash', '/'],
    ['an empty segment', '/a//b'],
    ['a trailing slash', '/a/'],
    ['a dot-dot segment', '/a/../b'],
    ['a dot segment', '/a/./b'],
    ['an encoded dot-dot', '/a/%2e%2e/b'],
    ['an upper-case encoded dot-dot', '/a/%2E%2E/b'],
    ['an encoded slash', '/a%2Fb'],
    ['an encoded backslash', '/a%5Cb'],
    ['a backslash', '/a\\b'],
    ['a query', '/a?x=1'],
    ['a fragment', '/a#x'],
    ['a NUL', '/a\0b'],
    ['a newline', '/a\nb'],
    ['a malformed escape', '/a/%E0%A4%A'],
    ['an opfs location with no folder', 'opfs:movie.mp4'],
    ['an opfs location with no name', 'opfs:data/'],
    ['an opfs location with no slash', 'opfs:data'],
    ['an unknown folder', 'opfs:other/x'],
    ['a temporary folder', 'opfs:.tmp/0b1f'],
    ['an upper-case folder', 'opfs:Data/x'],
    ['an upper-case scheme', 'OPFS:data/x'],
    ['a dot-dot name', 'opfs:data/a/../b'],
    ['an encoded dot-dot name', 'opfs:data/%2e%2e/x'],
    ['a leading-dot name', 'opfs:data/.hidden'],
    ['an upper-case name', 'opfs:data/Movie.mp4'],
    ['a NUL name', 'opfs:data/a\0b'],
    ['nine segments', 'opfs:data/a/b/c/d/e/f/g/h/i'],
  ])('refuses %s with permission-denied', (_label, location) => {
    expect(refusedCodes(location)).toBe('permission-denied');
  });
});
