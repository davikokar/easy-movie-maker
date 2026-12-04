import type { AssetChoice, AssetPicker, PickedAsset } from '../index';
import { MEMORY_LOCATION_PREFIX } from './fake-media-access';
import { putMemoryFile, tick } from './memory-files';
import type { MemoryFiles } from './memory-files';

export interface FakePickedFile {
  readonly name: string;
  readonly bytes: Uint8Array;
  readonly mimeType?: string;
}

export interface FakeAssetPicker extends AssetPicker {
  /** The user's answer to the next dialog: these files. */
  choose(files: readonly FakePickedFile[]): void;
  /** The user's answer to the next dialog: closing it. With no answer queued a dialog is dismissed too. */
  dismissNext(): void;
  /** What each dialog was asked to offer, oldest first. */
  readonly requests: readonly AssetChoice[];
}

export function createFakeAssetPicker(memory: MemoryFiles): FakeAssetPicker {
  const answers: (readonly FakePickedFile[] | undefined)[] = [];
  const requests: AssetChoice[] = [];
  let copied = 0;

  return {
    requests,

    choose(files) {
      answers.push(files);
    },

    dismissNext() {
      answers.push(undefined);
    },

    async pick(choice) {
      requests.push(choice);
      await tick();
      const files = answers.shift();
      if (!files || files.length === 0) {
        return { ok: false, failure: { code: 'cancelled', message: 'No file was chosen' } };
      }
      // Like Android and the browser, the chosen files are copied into app storage first.
      const picked: PickedAsset[] = files.map((file) => {
        copied += 1;
        const location = `${MEMORY_LOCATION_PREFIX}media/${copied}-${file.name.replace(/[^A-Za-z0-9._-]/g, '_')}`;
        putMemoryFile(memory, location, file.bytes);
        return {
          location,
          name: file.name,
          size: file.bytes.length,
          mimeType: file.mimeType ?? '',
        };
      });
      return { ok: true, value: picked };
    },
  };
}
