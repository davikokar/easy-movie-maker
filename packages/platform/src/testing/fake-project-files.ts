import { MAX_PROJECT_FILE_BYTES } from '../index';
import type { PlatformResult, ProjectEntry, ProjectFiles } from '../index';
import { MEMORY_LOCATION_PREFIX } from './fake-media-access';
import { filesUnder, tick } from './memory-files';
import type { MemoryFiles } from './memory-files';

export const FAKE_PROJECT_PREFIX = `${MEMORY_LOCATION_PREFIX}projects/`;

export interface FakeProjectFiles extends ProjectFiles {
  /** The next `write` fails with 'io-error' before it changes the file, as a crash before the rename would. */
  interruptNextWrite(): void;
}

function failure<T>(
  code: 'not-found' | 'permission-denied' | 'unsupported' | 'too-large' | 'io-error',
  message: string,
): PlatformResult<T> {
  return { ok: false, failure: { code, message } };
}

function entryOf(location: string, modified: number): ProjectEntry {
  return { location, name: location.slice(FAKE_PROJECT_PREFIX.length), modified };
}

/** The project files of a platform with no file dialogs (Android, the browser): app storage only. */
export function createFakeProjectFiles(memory: MemoryFiles): FakeProjectFiles {
  let interrupt = false;
  const handedOut = new Set<string>();
  const isProjectLocation = (location: string): boolean =>
    location.startsWith(FAKE_PROJECT_PREFIX) && location.length > FAKE_PROJECT_PREFIX.length;

  return {
    interruptNextWrite() {
      interrupt = true;
    },

    async list() {
      await tick();
      const entries = filesUnder(memory, FAKE_PROJECT_PREFIX)
        .map(({ name, file }) => entryOf(FAKE_PROJECT_PREFIX + name, file.modified))
        .sort((a, b) => b.modified - a.modified || a.name.localeCompare(b.name));
      return { ok: true, value: entries };
    },

    async chooseToOpen() {
      await tick();
      return failure('unsupported', 'There is no open dialog here; choose from list()');
    },

    async chooseToSave(suggestedName) {
      await tick();
      const stem =
        suggestedName
          .replace(/\.mmproj$/i, '')
          .replace(/[^A-Za-z0-9_-]+/g, '-')
          .replace(/^-+|-+$/g, '')
          .toLowerCase()
          .slice(0, 100) || 'project';
      let location = `${FAKE_PROJECT_PREFIX}${stem}.mmproj`;
      for (let n = 2; memory.files.has(location) || handedOut.has(location); n += 1) {
        location = `${FAKE_PROJECT_PREFIX}${stem}-${n}.mmproj`;
      }
      handedOut.add(location);
      return { ok: true, value: entryOf(location, 0) };
    },

    async read(location) {
      await tick();
      if (!isProjectLocation(location))
        return failure('permission-denied', `Not a project location: ${location}`);
      const file = memory.files.get(location);
      if (!file) return failure('not-found', `Nothing at ${location}`);
      if (file.bytes.length > MAX_PROJECT_FILE_BYTES) {
        return failure('too-large', `${file.bytes.length} bytes is over the project file limit`);
      }
      try {
        const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(file.bytes);
        return { ok: true, value: { entry: entryOf(location, file.modified), text } };
      } catch {
        return failure('io-error', 'The file is not UTF-8');
      }
    },

    async write(location, text) {
      await tick();
      if (!isProjectLocation(location))
        return failure('permission-denied', `Not a project location: ${location}`);
      if (interrupt) {
        interrupt = false;
        return failure('io-error', 'The write was interrupted');
      }
      const file = { bytes: new TextEncoder().encode(text), modified: memory.now() };
      memory.files.set(location, file);
      return { ok: true, value: entryOf(location, file.modified) };
    },
  };
}
