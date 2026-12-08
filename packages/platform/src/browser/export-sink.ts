import type { ExportedFile, ExportRequest, ExportSink } from '../index';
import { baseNameFrom, unusedName } from './file-names';
import { opfsLocation } from './locations';
import { attempt, defaultOpfsRoot, listStoredFiles, resolveLocks } from './opfs';
import type { BrowserStorageOptions } from './opfs';
import { createOpfsWriter } from './opfs-writer';

const EXTENSIONS: Record<ExportRequest['mimeType'], string> = {
  'video/mp4': 'mp4',
  'video/webm': 'webm',
};

/** Writes each export into the origin private file system under `exports/`, never over an earlier export. */
export function createBrowserExportSink(options: BrowserStorageOptions = {}): ExportSink {
  const getRoot = options.root ?? defaultOpfsRoot;

  return {
    async open(request) {
      const extension = EXTENSIONS[request.mimeType];
      const root = await attempt(getRoot);
      if (!root.ok) return root;
      const existing = await attempt(() => listStoredFiles(root.value, 'exports'));
      if (!existing.ok) return existing;

      const base = baseNameFrom(request.suggestedName, extension, 'movie');
      const name = unusedName(base, extension, new Set(existing.value.map((file) => file.name)));
      return createOpfsWriter<ExportedFile>({
        root: root.value,
        folder: 'exports',
        name,
        finish: (file) => ({
          location: opfsLocation('exports', file.name),
          displayName: file.name,
        }),
        locks: resolveLocks(options),
      });
    },
  };
}
