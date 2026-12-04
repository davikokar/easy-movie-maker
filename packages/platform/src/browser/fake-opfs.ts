import type { PlatformResult } from '../index';

// A fake origin private file system: a tree of directories and files that behaves as the spec describes.

interface FakeFile {
  kind: 'file';
  bytes: Uint8Array<ArrayBuffer>;
  modified: number;
}
interface FakeDirectory {
  kind: 'directory';
  children: Map<string, FakeFile | FakeDirectory>;
}

function domError(name: string): DOMException {
  return new DOMException(`${name} from the fake file system`, name);
}

export function makeFakeOpfs() {
  const control = {
    clock: 1_700_000_000_000,
    rootCalls: 0,
    getFileCalls: 0,
    quotaBytes: Number.POSITIVE_INFINITY,
    failNextWrite: undefined as string | undefined,
    failNextMove: undefined as string | undefined,
    moveAvailable: true,
    /** Every `removeEntry` in the directory of this name throws this error. */
    failRemoveIn: undefined as { directory: string; error: string } | undefined,
    /** Runs when a move starts, before it changes anything. */
    onMove: undefined as (() => void) | undefined,
  };
  const top: FakeDirectory = { kind: 'directory', children: new Map() };
  const tick = (): Promise<void> => Promise.resolve();

  class WritableStream {
    private buffer = new Uint8Array(0);

    constructor(private readonly target: FakeFile) {}

    async write(chunk: { type: string; position: number; data: Uint8Array }): Promise<void> {
      const copy = chunk.data.slice();
      await tick();
      if (control.failNextWrite) {
        const name = control.failNextWrite;
        control.failNextWrite = undefined;
        throw domError(name);
      }
      const end = chunk.position + copy.length;
      if (end > control.quotaBytes) throw domError('QuotaExceededError');
      if (end > this.buffer.length) {
        const grown = new Uint8Array(end);
        grown.set(this.buffer);
        this.buffer = grown;
      }
      this.buffer.set(copy, chunk.position);
    }

    async close(): Promise<void> {
      await tick();
      this.target.bytes = this.buffer;
      control.clock += 1;
      this.target.modified = control.clock;
    }

    async abort(): Promise<void> {
      await tick();
      this.buffer = new Uint8Array(0);
    }
  }

  class FileHandle {
    readonly kind = 'file';

    constructor(
      private parent: FakeDirectory,
      public name: string,
    ) {
      if (!control.moveAvailable) Object.defineProperty(this, 'move', { value: undefined });
    }

    private lookup(): FakeFile {
      const node = this.parent.children.get(this.name);
      if (node?.kind !== 'file') throw domError('NotFoundError');
      return node;
    }

    async getFile(): Promise<File> {
      await tick();
      control.getFileCalls += 1;
      const file = this.lookup();
      return new File([file.bytes], this.name, { lastModified: file.modified });
    }

    async createWritable(): Promise<WritableStream> {
      await tick();
      return new WritableStream(this.lookup());
    }

    async move(destination: DirectoryHandle, name: string): Promise<void> {
      control.onMove?.();
      await tick();
      if (control.failNextMove) {
        const failure = control.failNextMove;
        control.failNextMove = undefined;
        throw domError(failure);
      }
      const file = this.lookup();
      destination.node.children.set(name, file);
      if (destination.node !== this.parent || name !== this.name) {
        this.parent.children.delete(this.name);
      }
      this.parent = destination.node;
      this.name = name;
    }
  }

  class DirectoryHandle {
    readonly kind = 'directory';

    constructor(
      readonly node: FakeDirectory,
      readonly name: string,
    ) {}

    async getDirectoryHandle(name: string, options: { create?: boolean } = {}) {
      await tick();
      let child = this.node.children.get(name);
      if (!child) {
        if (!options.create) throw domError('NotFoundError');
        child = { kind: 'directory', children: new Map() };
        this.node.children.set(name, child);
      }
      if (child.kind !== 'directory') throw domError('TypeMismatchError');
      return new DirectoryHandle(child, name);
    }

    async getFileHandle(name: string, options: { create?: boolean } = {}) {
      await tick();
      let child = this.node.children.get(name);
      if (!child) {
        if (!options.create) throw domError('NotFoundError');
        control.clock += 1;
        child = { kind: 'file', bytes: new Uint8Array(0), modified: control.clock };
        this.node.children.set(name, child);
      }
      if (child.kind !== 'file') throw domError('TypeMismatchError');
      return new FileHandle(this.node, name);
    }

    async removeEntry(name: string, options: { recursive?: boolean } = {}): Promise<void> {
      await tick();
      if (control.failRemoveIn?.directory === this.name) throw domError(control.failRemoveIn.error);
      const child = this.node.children.get(name);
      if (!child) throw domError('NotFoundError');
      if (child.kind === 'directory' && child.children.size > 0 && !options.recursive) {
        throw domError('InvalidModificationError');
      }
      this.node.children.delete(name);
    }

    async *entries() {
      await tick();
      for (const [name, child] of [...this.node.children]) {
        yield [
          name,
          child.kind === 'directory'
            ? new DirectoryHandle(child, name)
            : new FileHandle(this.node, name),
        ] as const;
      }
    }
  }

  const directoryAt = (path: string, create: boolean): FakeDirectory | undefined => {
    let node = top;
    for (const segment of path.split('/').filter((part) => part !== '')) {
      let child = node.children.get(segment);
      if (!child && create) {
        child = { kind: 'directory', children: new Map() };
        node.children.set(segment, child);
      }
      if (child?.kind !== 'directory') return undefined;
      node = child;
    }
    return node;
  };

  const split = (path: string) => {
    const segments = path.split('/');
    return {
      directory: segments.slice(0, -1).join('/'),
      leaf: segments[segments.length - 1] as string,
    };
  };

  const paths = (): string[] => {
    const found: string[] = [];
    const walk = (directory: FakeDirectory, prefix: string): void => {
      for (const [name, child] of directory.children) {
        if (child.kind === 'directory') walk(child, `${prefix}${name}/`);
        else found.push(`${prefix}${name}`);
      }
    };
    walk(top, '');
    return found.sort();
  };

  return {
    control,
    paths,
    /** Puts a file in place as another page or an earlier session would have. */
    put(path: string, bytes: Uint8Array, options: { keepModified?: boolean } = {}): void {
      const { directory, leaf } = split(path);
      const target = directoryAt(directory, true);
      const existing = target?.children.get(leaf);
      control.clock += 1;
      target?.children.set(leaf, {
        kind: 'file',
        bytes: bytes.slice(),
        modified:
          options.keepModified && existing?.kind === 'file' ? existing.modified : control.clock,
      });
    },
    read(path: string): Uint8Array | undefined {
      const { directory, leaf } = split(path);
      const node = directoryAt(directory, false)?.children.get(leaf);
      return node?.kind === 'file' ? node.bytes : undefined;
    },
    root: async (): Promise<FileSystemDirectoryHandle> => {
      control.rootCalls += 1;
      return new DirectoryHandle(top, '') as unknown as FileSystemDirectoryHandle;
    },
  };
}

export type FakeOpfs = ReturnType<typeof makeFakeOpfs>;

export function pattern(length: number, seed = 1): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(length);
  for (let index = 0; index < length; index += 1) bytes[index] = (index * 31 + seed * 7 + 1) & 0xff;
  return bytes;
}

export function value<T>(result: PlatformResult<T>): T {
  if (!result.ok) throw new Error(`failed with ${result.failure.code}: ${result.failure.message}`);
  return result.value;
}

export function codeOf(result: PlatformResult<unknown>): string {
  return result.ok ? 'ok' : result.failure.code;
}
