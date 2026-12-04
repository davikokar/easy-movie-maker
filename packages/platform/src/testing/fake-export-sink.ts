import type { ExportedFile, ExportRequest, ExportSink } from '../index';
import { MEMORY_LOCATION_PREFIX } from './fake-media-access';
import { filesUnder, putMemoryFile, takeWriteRefusal, tick } from './memory-files';
import type { MemoryFiles } from './memory-files';
import { createMemoryWriter } from './memory-writer';

export const FAKE_EXPORT_PREFIX = `${MEMORY_LOCATION_PREFIX}exports/`;

export interface FakeExportSink extends ExportSink {
  /** The user dismisses the destination dialog the next time `open` shows it. */
  dismissNext(): void;
  /** The locations of every export file now, including one still being written. */
  exportedLocations(): readonly string[];
}

/** A file name that is valid anywhere, with the extension the mime type implies. */
export function exportFileName(request: ExportRequest): string {
  const extension = request.mimeType === 'video/webm' ? '.webm' : '.mp4';
  const stem = request.suggestedName
    .replace(/\.(mp4|webm)$/i, '')
    .replace(/[^A-Za-z0-9._ -]/g, '_')
    .replace(/^[. ]+|[. ]+$/g, '')
    .slice(0, 100);
  return (stem === '' ? 'movie' : stem) + extension;
}

export function createFakeExportSink(memory: MemoryFiles): FakeExportSink {
  let dismissed = false;
  let opened = 0;

  return {
    dismissNext() {
      dismissed = true;
    },

    exportedLocations() {
      return filesUnder(memory, FAKE_EXPORT_PREFIX).map(({ name }) => FAKE_EXPORT_PREFIX + name);
    },

    async open(request) {
      await tick();
      if (dismissed) {
        dismissed = false;
        return { ok: false, failure: { code: 'cancelled', message: 'The dialog was dismissed' } };
      }
      opened += 1;
      const displayName = exportFileName(request);
      const location = `${FAKE_EXPORT_PREFIX}${opened}-${displayName}`;
      // The destination file exists, empty, from the start, as a real one does while it is written.
      putMemoryFile(memory, location, new Uint8Array(0));
      const writer = createMemoryWriter<ExportedFile>({
        maxBytes: memory.maxFileBytes,
        takeRefusal: () => takeWriteRefusal(memory),
        onWritten(bytes) {
          memory.files.set(location, { bytes, modified: memory.now() });
        },
        onAbort() {
          memory.files.delete(location);
        },
        commit(bytes) {
          putMemoryFile(memory, location, bytes);
          return { location, displayName };
        },
      });
      return { ok: true, value: writer };
    },
  };
}
