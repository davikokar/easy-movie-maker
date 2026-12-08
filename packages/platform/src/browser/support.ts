export interface BrowserSupport {
  /** `navigator.storage.getDirectory` */
  readonly opfs: boolean;
  /** `FileSystemFileHandle.prototype.createWritable` */
  readonly writableFiles: boolean;
  /** `FileSystemFileHandle.prototype.move` */
  readonly moveFile: boolean;
  readonly abortSignalAny: boolean;
  /** `navigator.locks` */
  readonly webLocks: boolean;
  /** `navigator.wakeLock`; absent in a worker. */
  readonly wakeLock: boolean;
  /** A secure context with `crypto.subtle`. */
  readonly secureContext: boolean;
  /** The names above that are false, except `wakeLock` in a worker; empty when all is well. */
  readonly missing: readonly string[];
}

/** A property that is absent, or whose getter throws, reads as `undefined`. */
function read(target: unknown, key: string): unknown {
  if (target === null || (typeof target !== 'object' && typeof target !== 'function')) {
    return undefined;
  }
  try {
    return Reflect.get(target, key);
  } catch {
    return undefined;
  }
}

function isWorkerScope(scope: object): boolean {
  const workerScope = read(scope, 'WorkerGlobalScope');
  if (typeof workerScope !== 'function') return false;
  try {
    return scope instanceof workerScope;
  } catch {
    return false;
  }
}

/** What the browser offers that the app needs; presence checks only, nothing is called or requested. `scope` is the global object, replaceable in tests. */
export function browserSupport(scope: object = globalThis): BrowserSupport {
  const navigator = read(scope, 'navigator');
  const fileHandle = read(read(scope, 'FileSystemFileHandle'), 'prototype');
  const subtle = read(read(scope, 'crypto'), 'subtle');

  const opfs = typeof read(read(navigator, 'storage'), 'getDirectory') === 'function';
  const writableFiles = typeof read(fileHandle, 'createWritable') === 'function';
  const moveFile = typeof read(fileHandle, 'move') === 'function';
  const abortSignalAny = typeof read(read(scope, 'AbortSignal'), 'any') === 'function';
  const webLocks = typeof read(read(navigator, 'locks'), 'request') === 'function';
  const wakeLock = typeof read(read(navigator, 'wakeLock'), 'request') === 'function';
  const secureContext =
    read(scope, 'isSecureContext') === true && typeof subtle === 'object' && subtle !== null;

  const checks: readonly [string, boolean][] = [
    ['opfs', opfs],
    ['writableFiles', writableFiles],
    ['moveFile', moveFile],
    ['abortSignalAny', abortSignalAny],
    ['webLocks', webLocks],
    ['wakeLock', wakeLock || isWorkerScope(scope)],
    ['secureContext', secureContext],
  ];
  const missing = checks.filter(([, present]) => !present).map(([name]) => name);

  return {
    opfs,
    writableFiles,
    moveFile,
    abortSignalAny,
    webLocks,
    wakeLock,
    secureContext,
    missing,
  };
}
