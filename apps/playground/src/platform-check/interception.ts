function bound(target: object, property: string | symbol): unknown {
  const value: unknown = Reflect.get(target, property, target);
  return typeof value === 'function' ? (value.bind(target) as unknown) : value;
}

export interface Interception {
  /** Runs after `getFile()` took its snapshot and before the caller gets it. */
  readonly afterSnapshot?: () => Promise<void>;
  /** Replaces the snapshot the caller gets. */
  readonly wrapFile?: (file: File) => File;
  readonly wrapStream?: (stream: FileSystemWritableFileStream) => FileSystemWritableFileStream;
}

type MovableFileHandle = FileSystemFileHandle & {
  move(destination: FileSystemDirectoryHandle, name: string): Promise<void>;
};

const realDirectories = new WeakMap<object, FileSystemDirectoryHandle>();

// Hands the implementation real handles that misbehave where a test needs it.
export function interceptDirectory(
  directory: FileSystemDirectoryHandle,
  hooks: Interception,
): FileSystemDirectoryHandle {
  const wrapped = new Proxy(directory, {
    get(target, property) {
      if (property === 'getDirectoryHandle') {
        return async (name: string, options?: FileSystemGetDirectoryOptions) =>
          interceptDirectory(await target.getDirectoryHandle(name, options), hooks);
      }
      if (property === 'getFileHandle') {
        return async (name: string, options?: FileSystemGetFileOptions) =>
          interceptFile(await target.getFileHandle(name, options), hooks);
      }
      return bound(target, property);
    },
  });
  realDirectories.set(wrapped, directory);
  return wrapped;
}

function interceptFile(handle: FileSystemFileHandle, hooks: Interception): FileSystemFileHandle {
  return new Proxy(handle, {
    get(target, property) {
      if (property === 'getFile') {
        return async () => {
          const file = await target.getFile();
          await hooks.afterSnapshot?.();
          return hooks.wrapFile ? hooks.wrapFile(file) : file;
        };
      }
      if (property === 'createWritable') {
        return async (options?: FileSystemCreateWritableOptions) => {
          const stream = await target.createWritable(options);
          return hooks.wrapStream ? hooks.wrapStream(stream) : stream;
        };
      }
      if (property === 'move') {
        return (destination: FileSystemDirectoryHandle, name: string) =>
          (target as MovableFileHandle).move(realDirectories.get(destination) ?? destination, name);
      }
      return bound(target, property);
    },
  });
}

export function quotaExceededStream(
  stream: FileSystemWritableFileStream,
): FileSystemWritableFileStream {
  return new Proxy(stream, {
    get(target, property) {
      if (property === 'write') {
        return () =>
          Promise.reject(new DOMException('The quota is exceeded', 'QuotaExceededError'));
      }
      return bound(target, property);
    },
  });
}

/** A root whose next write fails once with a quota error, as a full disk does. */
export function refusableRoot(root: FileSystemDirectoryHandle): {
  readonly root: () => Promise<FileSystemDirectoryHandle>;
  readonly refuseNextWrite: () => void;
} {
  let refuse = false;
  const wrapped = interceptDirectory(root, {
    wrapStream: (stream) =>
      new Proxy(stream, {
        get(target, property) {
          if (property !== 'write') return bound(target, property);
          return (chunk: FileSystemWriteChunkType) => {
            if (!refuse) return target.write(chunk);
            refuse = false;
            return Promise.reject(new DOMException('The quota is exceeded', 'QuotaExceededError'));
          };
        },
      }),
  });
  return {
    root: async () => wrapped,
    refuseNextWrite() {
      refuse = true;
    },
  };
}

/** Counts the bytes a reader takes from a file: a slice's bytes when read, the whole file for a whole read. */
export function countingFile(file: File, count: (bytes: number) => void): File {
  const wholeReads = new Set<string | symbol>(['arrayBuffer', 'bytes', 'text', 'stream']);
  return new Proxy(file, {
    get(target, property) {
      if (property === 'slice') {
        return (start?: number, end?: number, type?: string): Blob => {
          const piece = target.slice(start, end, type);
          return new Proxy(piece, {
            get(blob, name) {
              if (name !== 'arrayBuffer') return bound(blob, name);
              return async () => {
                const buffer = await blob.arrayBuffer();
                count(buffer.byteLength);
                return buffer;
              };
            },
          });
        };
      }
      if (wholeReads.has(property)) count(target.size);
      return bound(target, property);
    },
  });
}
