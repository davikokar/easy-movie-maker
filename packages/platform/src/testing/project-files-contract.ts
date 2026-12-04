import { MAX_PROJECT_FILE_BYTES } from '../index';
import type { ProjectFiles } from '../index';
import { check, failedWith, isPlainData, pause, sameValue, skip, succeeded } from './contract';
import type { ContractSuite } from './contract';

export interface ProjectFilesSubject {
  readonly files: ProjectFiles;
  /** Puts a file with exactly these bytes where `files` reads projects, and returns its location. */
  seed(bytes: Uint8Array): Promise<string>;
  /** A location with data behind it that `files` must not read or write (outside app storage). */
  readonly outsideLocation: string;
  /** The next `write` fails before it changes the file, as a crash before the rename would; where it can. */
  interruptNextWrite?(): void;
}

const CLOCK_STEP_MS = 20;

async function saveNew(files: ProjectFiles, name: string, text: string): Promise<string> {
  const entry = succeeded(await files.chooseToSave(name), `chooseToSave ${name}`);
  succeeded(await files.write(entry.location, text), `write ${name}`);
  return entry.location;
}

/** The rules of a platform whose project files all live in app storage (Android, the browser). */
export const projectFilesContract: ContractSuite<ProjectFilesSubject> = {
  name: 'ProjectFiles',
  cases: [
    {
      name: 'list of an empty storage is an empty list',
      async run({ files }) {
        sameValue(succeeded(await files.list(), 'list').length, 0, 'entries');
      },
    },
    {
      name: 'chooseToOpen is unsupported',
      async run({ files }) {
        failedWith(await files.chooseToOpen(), 'unsupported', 'chooseToOpen');
      },
    },
    {
      name: 'chooseToSave gives a new location and creates no file',
      async run({ files }) {
        const entry = succeeded(await files.chooseToSave('My holiday.mmproj'), 'chooseToSave');
        check(entry.location !== '' && entry.name !== '', 'the entry has no location or name');
        check(!entry.name.includes('/') && !entry.name.includes('\\'), 'the name has a folder');
        sameValue(entry.modified, 0, 'modified of an unwritten location');
        failedWith(await files.read(entry.location), 'not-found', 'read of the unwritten location');
        sameValue(succeeded(await files.list(), 'list').length, 0, 'entries');
      },
    },
    {
      name: 'chooseToSave does not give the location of a project that exists',
      async run({ files }) {
        const first = await saveNew(files, 'movie.mmproj', 'one');
        const second = succeeded(await files.chooseToSave('movie.mmproj'), 'chooseToSave again');
        check(second.location !== first, 'the location of an existing project was given again');
      },
    },
    {
      name: 'chooseToSave turns any suggested name into a valid one',
      async run({ files }) {
        for (const name of ['', '../../x', 'a/b\\c', 'x'.repeat(1000), 'CON', 'a\0b']) {
          const entry = succeeded(
            await files.chooseToSave(name),
            `chooseToSave ${JSON.stringify(name.slice(0, 10))}`,
          );
          succeeded(await files.write(entry.location, '{}'), 'write');
          const text = succeeded(await files.read(entry.location), 'read');
          sameValue(text.text, '{}', 'text');
        }
      },
    },
    {
      name: 'write then read round-trips the text',
      async run({ files }) {
        const text = '{"title":"héllo ✓ 日本語 🎬","n":1}';
        const location = await saveNew(files, 'a.mmproj', text);
        const read = succeeded(await files.read(location), 'read');
        sameValue(read.text, text, 'text');
        sameValue(read.entry.location, location, 'entry location');
        check(read.entry.modified > 0, 'the entry has no modification time');
        isPlainData(read, 'a read value');
      },
    },
    {
      name: 'write returns the entry and replaces the earlier content',
      async run({ files }) {
        const location = await saveNew(files, 'a.mmproj', 'a long first version of the text');
        const entry = succeeded(await files.write(location, 'short'), 'rewrite');
        sameValue(entry.location, location, 'entry location');
        check(entry.modified > 0, 'the entry has no modification time');
        sameValue(succeeded(await files.read(location), 'read').text, 'short', 'text');
        sameValue(succeeded(await files.list(), 'list').length, 1, 'entries');
      },
    },
    {
      name: 'list gives every project, newest first',
      async run({ files }) {
        const a = await saveNew(files, 'a.mmproj', 'a');
        await pause(CLOCK_STEP_MS);
        const b = await saveNew(files, 'b.mmproj', 'b');
        await pause(CLOCK_STEP_MS);
        const c = await saveNew(files, 'c.mmproj', 'c');
        sameValue(
          succeeded(await files.list(), 'list').map((entry) => entry.location),
          [c, b, a],
          'order',
        );
        await pause(CLOCK_STEP_MS);
        succeeded(await files.write(a, 'a again'), 'rewrite a');
        const listed = succeeded(await files.list(), 'list again');
        sameValue(
          listed.map((entry) => entry.location),
          [a, c, b],
          'order after a rewrite',
        );
        isPlainData(listed, 'the list');
      },
    },
    {
      name: 'read of a missing project is not-found',
      async run({ files }) {
        const entry = succeeded(await files.chooseToSave('missing.mmproj'), 'chooseToSave');
        failedWith(await files.read(entry.location), 'not-found', 'read');
      },
    },
    {
      name: 'a location outside app storage is refused for read and write',
      async run(subject) {
        const { files, outsideLocation } = subject;
        failedWith(await files.read(outsideLocation), ['permission-denied', 'not-found'], 'read');
        failedWith(
          await files.write(outsideLocation, '{}'),
          ['permission-denied', 'not-found'],
          'write',
        );
      },
    },
    {
      name: 'a file of the limit is read, and one byte over is too-large',
      async run({ files, seed }) {
        const atLimit = await seed(new Uint8Array(MAX_PROJECT_FILE_BYTES).fill(0x20));
        const read = succeeded(await files.read(atLimit), 'read at the limit');
        sameValue(read.text.length, MAX_PROJECT_FILE_BYTES, 'length at the limit');
        const overLimit = await seed(new Uint8Array(MAX_PROJECT_FILE_BYTES + 1).fill(0x20));
        failedWith(await files.read(overLimit), 'too-large', 'read over the limit');
      },
    },
    {
      name: 'bytes that are not UTF-8 are io-error',
      async run({ files, seed }) {
        for (const bytes of [
          [0xff, 0xfe, 0x41],
          [0xc3, 0x28],
          [0x41, 0x80],
          [0xe2, 0x82],
        ]) {
          const location = await seed(new Uint8Array(bytes));
          failedWith(await files.read(location), 'io-error', `read of bytes ${bytes.join(',')}`);
        }
      },
    },
    {
      name: 'an interrupted write leaves the old text, never a mix',
      async run(subject) {
        if (!subject.interruptNextWrite) skip('the subject cannot interrupt a write');
        const location = await saveNew(
          subject.files,
          'a.mmproj',
          'the old text, which is long enough to show a mix',
        );
        subject.interruptNextWrite();
        const result = await subject.files.write(location, 'new');
        check(!result.ok, 'an interrupted write succeeded');
        sameValue(
          succeeded(await subject.files.read(location), 'read after the interruption').text,
          'the old text, which is long enough to show a mix',
          'text',
        );
      },
    },
  ],
};
