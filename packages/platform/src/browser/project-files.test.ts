import { afterEach, describe, expect, it, vi } from 'vitest';

import { MAX_PROJECT_FILE_BYTES } from '../index';
import { codeOf, makeFakeOpfs, pattern, value } from './fake-opfs';
import type { FakeOpfs } from './fake-opfs';
import { createBrowserMediaAccess, createBrowserProjectFiles } from './index';
import { TEMPORARY_FOLDER } from './opfs';

function setup() {
  const fake = makeFakeOpfs();
  return {
    fake,
    projects: createBrowserProjectFiles({ root: fake.root }),
    access: createBrowserMediaAccess({ root: fake.root }),
  };
}

const encode = (text: string): Uint8Array => new TextEncoder().encode(text);

const leftovers = (fake: FakeOpfs): string[] =>
  fake.paths().filter((path) => path.startsWith(`${TEMPORARY_FOLDER}/`));

const LOCATION = 'opfs:projects/holiday.mmproj';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('ProjectFiles over a fake origin private file system', () => {
  describe('list', () => {
    it('is empty before any project exists', async () => {
      const { projects } = setup();

      expect(value(await projects.list())).toEqual([]);
    });

    it('gives every project, newest first, as plain data', async () => {
      const { fake, projects } = setup();
      fake.put('projects/a.mmproj', encode('a'));
      fake.put('projects/b.mmproj', encode('b'));
      fake.put('projects/c.mmproj', encode('c'));

      const listed = value(await projects.list());

      expect(listed.map((entry) => entry.name)).toEqual(['c.mmproj', 'b.mmproj', 'a.mmproj']);
      expect(listed[0]?.location).toBe('opfs:projects/c.mmproj');
      expect(listed[0]?.modified).toBeGreaterThan(listed[2]?.modified ?? Infinity);
      expect(structuredClone(listed)).toEqual(listed);
    });

    it('lists only .mmproj files directly in projects/', async () => {
      const { fake, projects } = setup();
      fake.put('projects/a.mmproj', encode('a'));
      fake.put('projects/notes.txt', encode('x'));
      fake.put('projects/nested/b.mmproj', encode('b'));
      fake.put('media/c.mmproj', encode('c'));

      const listed = value(await projects.list());

      expect(listed.map((entry) => entry.name)).toEqual(['a.mmproj']);
    });

    it('answers a missing file system root as a failure', async () => {
      const projects = createBrowserProjectFiles({
        root: async () => {
          throw new DOMException('denied', 'SecurityError');
        },
      });

      expect(codeOf(await projects.list())).toBe('io-error');
    });
  });

  describe('chooseToOpen', () => {
    it('answers unsupported, because the UI chooses from list()', async () => {
      const { projects } = setup();

      expect(codeOf(await projects.chooseToOpen())).toBe('unsupported');
    });
  });

  describe('chooseToSave', () => {
    it('gives a new location in projects/ from the suggested name, not yet written', async () => {
      const { fake, projects } = setup();

      const entry = value(await projects.chooseToSave('My Holiday 2026'));

      expect(entry).toEqual({
        location: 'opfs:projects/my-holiday-2026.mmproj',
        name: 'my-holiday-2026.mmproj',
        modified: 0,
      });
      expect(fake.paths()).toEqual([]);
    });

    it('keeps a .mmproj the user typed from doubling', async () => {
      const { projects } = setup();

      expect(value(await projects.chooseToSave('Trip.mmproj')).name).toBe('trip.mmproj');
    });

    it.each([
      ['a path', '../../x/y', 'x-y.mmproj'],
      ['nothing usable', '???', 'project.mmproj'],
      ['the empty name', '', 'project.mmproj'],
    ])('makes a valid name from %s', async (_label, suggested, expected) => {
      const { projects } = setup();

      expect(value(await projects.chooseToSave(suggested)).name).toBe(expected);
    });

    it('never gives the location of another project', async () => {
      const { fake, projects } = setup();
      fake.put('projects/trip.mmproj', encode('{}'));
      fake.put('projects/trip-2.mmproj', encode('{}'));

      const entry = value(await projects.chooseToSave('Trip'));

      expect(entry.name).toBe('trip-3.mmproj');
    });
  });

  describe('write and read', () => {
    it('reads back what it wrote, with a name and a modification time', async () => {
      const { projects } = setup();
      const text = '{"title":"Ünïcode 日本語 😀"}';

      const written = value(await projects.write(LOCATION, text));
      const read = value(await projects.read(LOCATION));

      expect(written).toEqual({
        location: LOCATION,
        name: 'holiday.mmproj',
        modified: read.entry.modified,
      });
      expect(read.text).toBe(text);
      expect(read.entry.modified).toBeGreaterThan(0);
      expect(value(await projects.list())).toEqual([read.entry]);
    });

    it('stores UTF-8 bytes', async () => {
      const { fake, projects } = setup();

      value(await projects.write(LOCATION, 'é'));

      expect(fake.read('projects/holiday.mmproj')).toEqual(new Uint8Array([0xc3, 0xa9]));
    });

    it('writes a project to the location chooseToSave gave', async () => {
      const { projects } = setup();
      const chosen = value(await projects.chooseToSave('New one'));

      value(await projects.write(chosen.location, '{}'));

      expect(value(await projects.read(chosen.location)).text).toBe('{}');
    });

    it('reads and writes an empty project', async () => {
      const { projects } = setup();

      value(await projects.write(LOCATION, ''));

      expect(value(await projects.read(LOCATION)).text).toBe('');
    });

    it('replaces the earlier text, and leaves nothing staged', async () => {
      const { fake, projects } = setup();
      value(await projects.write(LOCATION, 'old'));

      value(await projects.write(LOCATION, 'new and longer'));

      expect(value(await projects.read(LOCATION)).text).toBe('new and longer');
      expect(fake.paths()).toEqual(['projects/holiday.mmproj']);
    });

    it('keeps the old text when the new text cannot be stored', async () => {
      const { fake, projects } = setup();
      value(await projects.write(LOCATION, 'old'));
      fake.control.failNextWrite = 'QuotaExceededError';

      expect(codeOf(await projects.write(LOCATION, 'new'))).toBe('no-space');

      expect(value(await projects.read(LOCATION)).text).toBe('old');
      expect(leftovers(fake)).toEqual([]);
    });

    it('keeps the old text when the swap fails', async () => {
      const { fake, projects } = setup();
      value(await projects.write(LOCATION, 'old'));
      fake.control.failNextMove = 'InvalidModificationError';

      expect(codeOf(await projects.write(LOCATION, 'new'))).toBe('io-error');

      expect(value(await projects.read(LOCATION)).text).toBe('old');
      expect(leftovers(fake)).toEqual([]);
    });

    it('creates no project when the first write fails', async () => {
      const { fake, projects } = setup();
      fake.control.failNextMove = 'InvalidModificationError';

      await projects.write(LOCATION, 'new');

      expect(fake.paths()).toEqual([]);
    });

    it('answers unsupported where handles cannot move, and keeps the old text', async () => {
      const { fake, projects } = setup();
      value(await projects.write(LOCATION, 'old'));
      fake.control.moveAvailable = false;

      expect(codeOf(await projects.write(LOCATION, 'new'))).toBe('unsupported');

      expect(value(await projects.read(LOCATION)).text).toBe('old');
    });

    it('answers a missing project as not-found', async () => {
      const { projects } = setup();

      expect(codeOf(await projects.read(LOCATION))).toBe('not-found');
    });

    it('reads a project through MediaAccess too', async () => {
      const { projects, access } = setup();
      value(await projects.write(LOCATION, 'abc'));

      const reader = value(await access.open(LOCATION));

      expect(value(await reader.read(0, 3))).toEqual(encode('abc'));
    });
  });

  describe('the size cap', () => {
    it('reads a file of exactly MAX_PROJECT_FILE_BYTES', async () => {
      const { fake, projects } = setup();
      fake.put('projects/big.mmproj', new Uint8Array(MAX_PROJECT_FILE_BYTES).fill(0x61));

      const read = value(await projects.read('opfs:projects/big.mmproj'));

      expect(read.text.length).toBe(MAX_PROJECT_FILE_BYTES);
    });

    it('answers too-large for one byte more, without reading it', async () => {
      const { fake, projects } = setup();
      fake.put('projects/big.mmproj', new Uint8Array(MAX_PROJECT_FILE_BYTES + 1));
      const arrayBuffer = vi.spyOn(Blob.prototype, 'arrayBuffer');
      const text = vi.spyOn(Blob.prototype, 'text');
      const stream = vi.spyOn(Blob.prototype, 'stream');

      expect(codeOf(await projects.read('opfs:projects/big.mmproj'))).toBe('too-large');

      expect(arrayBuffer).not.toHaveBeenCalled();
      expect(text).not.toHaveBeenCalled();
      expect(stream).not.toHaveBeenCalled();
    });

    it('refuses to write text that read would refuse, and creates no file', async () => {
      const { fake, projects } = setup();

      const result = await projects.write(LOCATION, 'a'.repeat(MAX_PROJECT_FILE_BYTES + 1));

      expect(codeOf(result)).toBe('too-large');
      expect(fake.paths()).toEqual([]);
    });
  });

  describe('bytes that are not UTF-8', () => {
    it.each([
      ['a lone continuation byte', [0x61, 0x80, 0x62]],
      ['0xff', [0xff, 0xfe, 0x41]],
      ['a truncated sequence', [0xe6, 0x97]],
    ])('answers io-error for %s, with no replacement character', async (_label, bytes) => {
      const { fake, projects } = setup();
      fake.put('projects/bad.mmproj', new Uint8Array(bytes));

      expect(codeOf(await projects.read('opfs:projects/bad.mmproj'))).toBe('io-error');
    });
  });

  describe('locations that are not project files', () => {
    it.each([
      ['another folder', 'opfs:media/holiday.mmproj'],
      ['a file of another kind', 'opfs:projects/holiday.txt'],
      ['a nested name', 'opfs:projects/dir/holiday.mmproj'],
      ['dot-dot', 'opfs:projects/../holiday.mmproj'],
      ['an upper-case name', 'opfs:projects/Holiday.mmproj'],
      ['a served path', '/index.html'],
      ['another origin', 'https://example.com/holiday.mmproj'],
      ['a bare name', 'holiday.mmproj'],
      ['the empty location', ''],
    ])('refuses %s with permission-denied, in read and write alike', async (_label, location) => {
      const { fake, projects } = setup();
      fake.put('media/holiday.mmproj', pattern(4));
      const before = fake.paths();

      expect(codeOf(await projects.read(location))).toBe('permission-denied');
      expect(codeOf(await projects.write(location, 'x'))).toBe('permission-denied');

      expect(fake.paths()).toEqual(before);
    });
  });

  it('answers unsupported where the page has no origin private file system', async () => {
    const projects = createBrowserProjectFiles();

    expect(codeOf(await projects.list())).toBe('unsupported');
    expect(codeOf(await projects.read(LOCATION))).toBe('unsupported');
    expect(codeOf(await projects.write(LOCATION, 'x'))).toBe('unsupported');
  });
});
