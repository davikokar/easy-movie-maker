import type {
  AssetChoice,
  AssetPicker,
  PickedAsset,
  PlatformFailure,
  PlatformResult,
} from '../index';
import { opfsLocation } from './locations';
import { attempt, defaultOpfsRoot, failureOf, removeStoredFile, resolveLocks } from './opfs';
import type { BrowserStorageOptions, LockManagerLike } from './opfs';
import { createOpfsWriter } from './opfs-writer';

const FOLDER = 'media';
const COPY_CHUNK_BYTES = 4 * 1024 * 1024;

/** What a picker dialog offers: MIME types, each with the extensions that stand for it. */
export interface FilePickRequest {
  readonly description: string;
  readonly accept: Readonly<Record<string, readonly string[]>>;
}

/** Shows the browser's file dialog from a user gesture; resolves no files when it is dismissed. */
export type ChooseFiles = (request: FilePickRequest) => Promise<readonly File[]>;

export interface BrowserAssetPickerOptions extends BrowserStorageOptions {
  /** `showOpenFilePicker` where the browser has it, else an `<input type="file">`. */
  readonly chooseFiles?: ChooseFiles;
}

export const PICK_REQUESTS: Readonly<Record<AssetChoice, FilePickRequest>> = {
  visual: {
    description: 'Photos and videos',
    accept: {
      'image/jpeg': ['.jpg', '.jpeg'],
      'image/png': ['.png'],
      'image/webp': ['.webp'],
      'video/mp4': ['.mp4', '.m4v'],
      'video/quicktime': ['.mov'],
      'video/webm': ['.webm'],
    },
  },
  audio: {
    description: 'Audio files',
    accept: {
      'audio/mpeg': ['.mp3'],
      'audio/wav': ['.wav'],
      'audio/mp4': ['.m4a'],
      'audio/aac': ['.aac'],
      'audio/ogg': ['.ogg', '.oga', '.opus'],
      'audio/flac': ['.flac'],
    },
  },
};

interface OpenFilePickerGlobal {
  showOpenFilePicker?: (options: {
    multiple: boolean;
    excludeAcceptAllOption: boolean;
    types: { description: string; accept: Readonly<Record<string, readonly string[]>> }[];
  }) => Promise<{ getFile(): Promise<File> }[]>;
}

function acceptAttribute(request: FilePickRequest): string {
  return Object.entries(request.accept)
    .flatMap(([mimeType, extensions]) => [mimeType, ...extensions])
    .join(',');
}

function chooseWithInput(request: FilePickRequest): Promise<readonly File[]> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.multiple = true;
    input.accept = acceptAttribute(request);
    input.addEventListener('change', () => resolve(Array.from(input.files ?? [])), { once: true });
    input.addEventListener('cancel', () => resolve([]), { once: true });
    input.click();
  });
}

const defaultChooseFiles: ChooseFiles = async (request) => {
  const { showOpenFilePicker } = globalThis as OpenFilePickerGlobal;
  if (typeof showOpenFilePicker === 'function') {
    try {
      const handles = await showOpenFilePicker.call(globalThis, {
        multiple: true,
        excludeAcceptAllOption: true,
        types: [{ description: request.description, accept: request.accept }],
      });
      return await Promise.all(handles.map((handle) => handle.getFile()));
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return [];
      throw error;
    }
  }
  if (typeof document === 'undefined') {
    throw new DOMException('The browser has no file picker', 'NotSupportedError');
  }
  return chooseWithInput(request);
};

function pickerFailureOf(error: unknown): PlatformFailure {
  if (error instanceof DOMException && ['SecurityError', 'NotAllowedError'].includes(error.name)) {
    return { code: 'permission-denied', message: `${error.name}: ${error.message}` };
  }
  return failureOf(error);
}

// The extension stays so that what reads the copy can still tell the format from the name.
function generatedName(originalName: string): string {
  const extension = /\.([A-Za-z0-9]{1,8})$/.exec(originalName)?.[1]?.toLowerCase();
  const id = crypto.randomUUID();
  return extension ? `${id}.${extension}` : id;
}

interface Copy {
  readonly name: string;
  readonly asset: PickedAsset;
}

async function copyIntoMedia(
  root: FileSystemDirectoryHandle,
  locks: LockManagerLike | undefined,
  file: File,
): Promise<PlatformResult<Copy>> {
  const name = generatedName(file.name);
  const opened = await createOpfsWriter<Copy>({
    root,
    folder: FOLDER,
    name,
    locks,
    finish: (stored) => ({
      name,
      asset: {
        location: opfsLocation(FOLDER, name),
        name: file.name,
        size: stored.size,
        mimeType: file.type,
      },
    }),
  });
  if (!opened.ok) return opened;
  const writer = opened.value;

  for (let position = 0; position < file.size; position += COPY_CHUNK_BYTES) {
    const chunk = await attempt(
      async () =>
        new Uint8Array(await file.slice(position, position + COPY_CHUNK_BYTES).arrayBuffer()),
    );
    const written = chunk.ok ? await writer.write(position, chunk.value) : chunk;
    if (!written.ok) {
      await writer.abort();
      return written;
    }
  }
  return writer.close();
}

/** Copies each chosen file into the origin private file system under `media/`, so the original may move. */
export function createBrowserAssetPicker(options: BrowserAssetPickerOptions = {}): AssetPicker {
  const getRoot = options.root ?? defaultOpfsRoot;
  const chooseFiles = options.chooseFiles ?? defaultChooseFiles;

  return {
    async pick(choice) {
      let files: readonly File[];
      try {
        // Called before any await: the browser wants the dialog opened inside the user's gesture.
        files = await chooseFiles(PICK_REQUESTS[choice]);
      } catch (error) {
        return { ok: false, failure: pickerFailureOf(error) };
      }
      if (files.length === 0) {
        return { ok: false, failure: { code: 'cancelled', message: 'No file was chosen' } };
      }

      const root = await attempt(getRoot);
      if (!root.ok) return root;
      const copied: Copy[] = [];
      for (const file of files) {
        const result = await copyIntoMedia(root.value, resolveLocks(options), file);
        if (!result.ok) {
          // All or nothing: a copy that cannot be removed does not hide the original failure.
          for (const { name } of copied) {
            await removeStoredFile(root.value, FOLDER, name).catch(() => undefined);
          }
          return result;
        }
        copied.push(result.value);
      }
      return { ok: true, value: copied.map(({ asset }) => asset) };
    },
  };
}
