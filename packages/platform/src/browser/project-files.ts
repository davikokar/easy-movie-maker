import { MAX_PROJECT_FILE_BYTES } from '../index';
import type {
  PlatformFailure,
  PlatformResult,
  ProjectEntry,
  ProjectFiles,
  ProjectText,
} from '../index';
import { baseNameFrom, unusedName } from './file-names';
import { opfsLocation, parseLocation } from './locations';
import { attempt, defaultOpfsRoot, listStoredFiles, resolveLocks, storedFileHandle } from './opfs';
import type { BrowserStorageOptions } from './opfs';
import { createOpfsWriter } from './opfs-writer';

const FOLDER = 'projects';
const EXTENSION = 'mmproj';

const isProjectName = (name: string): boolean =>
  name.endsWith(`.${EXTENSION}`) && !name.includes('/');

function entryOf(name: string, modified: number): ProjectEntry {
  return { location: opfsLocation(FOLDER, name), name, modified };
}

function failed<T>(code: PlatformFailure['code'], message: string): PlatformResult<T> {
  return { ok: false, failure: { code, message } };
}

/** The project file name a location holds, or why it is refused. */
function projectNameOf(location: string): PlatformResult<string> {
  const parsed = parseLocation(location);
  if (parsed.kind === 'refused') return { ok: false, failure: parsed.failure };
  if (parsed.kind === 'opfs' && parsed.folder === FOLDER && isProjectName(parsed.name)) {
    return { ok: true, value: parsed.name };
  }
  return failed('permission-denied', `Not a project file location: ${JSON.stringify(location)}`);
}

/** Project files in the origin private file system under `projects/`; the UI chooses from `list()`. */
export function createBrowserProjectFiles(options: BrowserStorageOptions = {}): ProjectFiles {
  const getRoot = options.root ?? defaultOpfsRoot;

  const listProjects = async () => {
    const files = await listStoredFiles(await getRoot(), FOLDER);
    return files.filter((file) => isProjectName(file.name));
  };

  return {
    list() {
      return attempt(async () =>
        (await listProjects())
          .map((file) => entryOf(file.name, file.modified))
          .sort((a, b) => b.modified - a.modified || a.name.localeCompare(b.name)),
      );
    },

    async chooseToOpen() {
      return failed('unsupported', 'The browser has no open dialog; choose from list()');
    },

    chooseToSave(suggestedName) {
      return attempt(async () => {
        const taken = new Set((await listProjects()).map((file) => file.name));
        const base = baseNameFrom(suggestedName, EXTENSION, 'project');
        return entryOf(unusedName(base, EXTENSION, taken), 0);
      });
    },

    async read(location) {
      const named = projectNameOf(location);
      if (!named.ok) return named;
      const loaded = await attempt(async (): Promise<PlatformResult<ProjectText>> => {
        const handle = await storedFileHandle(await getRoot(), FOLDER, named.value);
        const file = await handle.getFile();
        if (file.size > MAX_PROJECT_FILE_BYTES) {
          return failed('too-large', `Larger than ${MAX_PROJECT_FILE_BYTES} bytes`);
        }
        const bytes = await file.arrayBuffer();
        try {
          const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
          return { ok: true, value: { entry: entryOf(named.value, file.lastModified), text } };
        } catch {
          return failed('io-error', 'The file is not valid UTF-8');
        }
      });
      return loaded.ok ? loaded.value : loaded;
    },

    async write(location, text) {
      const named = projectNameOf(location);
      if (!named.ok) return named;
      const bytes = new TextEncoder().encode(text);
      if (bytes.byteLength > MAX_PROJECT_FILE_BYTES) {
        return failed('too-large', `Larger than ${MAX_PROJECT_FILE_BYTES} bytes`);
      }
      const root = await attempt(getRoot);
      if (!root.ok) return root;
      const opened = await createOpfsWriter({
        root: root.value,
        folder: FOLDER,
        name: named.value,
        finish: (file) => entryOf(file.name, file.modified),
        locks: resolveLocks(options),
      });
      if (!opened.ok) return opened;
      const written = await opened.value.write(0, bytes);
      if (!written.ok) {
        await opened.value.abort();
        return written;
      }
      return opened.value.close();
    },
  };
}
