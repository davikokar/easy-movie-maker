import { checkStoreName } from '../index';
import type { AppArea, AppPaths, AppStore } from '../index';
import { opfsLocation } from './locations';
import { attempt, defaultOpfsRoot, listStoredFiles, removeStoredFile, resolveLocks } from './opfs';
import type { BrowserStorageOptions } from './opfs';
import { createOpfsWriter } from './opfs-writer';

/** One OPFS folder per area; works on any thread, a dedicated worker included. */
export function createBrowserAppPaths(options: BrowserStorageOptions = {}): AppPaths {
  const getRoot = options.root ?? defaultOpfsRoot;

  const storeOf = (area: AppArea): AppStore => ({
    location: (name) => opfsLocation(area, name),

    async create(name) {
      checkStoreName(name);
      const root = await attempt(getRoot);
      if (!root.ok) return root;
      return createOpfsWriter({
        root: root.value,
        folder: area,
        name,
        finish: (file) => file,
        locks: resolveLocks(options),
      });
    },

    async list() {
      return attempt(async () => listStoredFiles(await getRoot(), area));
    },

    async delete(name) {
      checkStoreName(name);
      return attempt(async () => {
        await removeStoredFile(await getRoot(), area, name);
        return undefined;
      });
    },
  });

  return { store: storeOf };
}
