import { checkStoreName } from '../index';
import type { AppArea, AppPaths, AppStore, StoredFile } from '../index';
import { MEMORY_LOCATION_PREFIX } from './fake-media-access';
import { filesUnder, putMemoryFile, takeWriteRefusal, tick } from './memory-files';
import type { MemoryFiles } from './memory-files';
import { createMemoryWriter } from './memory-writer';

export function createFakeAppPaths(memory: MemoryFiles): AppPaths {
  return { store: (area) => createStore(memory, area) };
}

function createStore(memory: MemoryFiles, area: AppArea): AppStore {
  const prefix = `${MEMORY_LOCATION_PREFIX}app/${area}/`;
  const locationOf = (name: string): string => {
    checkStoreName(name);
    return prefix + name;
  };

  return {
    location: locationOf,

    async create(name) {
      const location = locationOf(name);
      await tick();
      const writer = createMemoryWriter<StoredFile>({
        maxBytes: memory.maxFileBytes,
        takeRefusal: () => takeWriteRefusal(memory),
        commit(bytes) {
          const file = putMemoryFile(memory, location, bytes);
          return { name, size: file.bytes.length, modified: file.modified };
        },
      });
      return { ok: true, value: writer };
    },

    async list() {
      await tick();
      const stored = filesUnder(memory, prefix).map(({ name, file }) => ({
        name,
        size: file.bytes.length,
        modified: file.modified,
      }));
      return { ok: true, value: stored };
    },

    async delete(name) {
      const location = locationOf(name);
      await tick();
      memory.files.delete(location);
      return { ok: true, value: undefined };
    },
  };
}
