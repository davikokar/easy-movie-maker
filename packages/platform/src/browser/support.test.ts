import { describe, expect, it } from 'vitest';

import { browserSupport } from './index';

class FakeWorkerGlobalScope {}

function pageScope(): Record<string, unknown> {
  class Handle {
    createWritable(): void {}
    move(): void {}
  }
  return {
    navigator: {
      storage: { getDirectory: () => undefined },
      locks: { request: () => undefined },
      wakeLock: { request: () => undefined },
    },
    FileSystemFileHandle: Handle,
    AbortSignal: { any: () => undefined },
    crypto: { subtle: {} },
    isSecureContext: true,
  };
}

function prototypeOf(scope: Record<string, unknown>): Record<string, unknown> {
  return (scope.FileSystemFileHandle as { prototype: Record<string, unknown> }).prototype;
}

function workerScope(): object {
  const scope = Object.assign(new FakeWorkerGlobalScope(), pageScope(), {
    WorkerGlobalScope: FakeWorkerGlobalScope,
  });
  delete (scope.navigator as Record<string, unknown>).wakeLock;
  return scope;
}

const everything = {
  opfs: true,
  writableFiles: true,
  moveFile: true,
  abortSignalAny: true,
  webLocks: true,
  wakeLock: true,
  secureContext: true,
  missing: [],
};

describe('browserSupport', () => {
  it('reports everything present on a full page', () => {
    expect(browserSupport(pageScope())).toEqual(everything);
  });

  it('reports nothing present, without throwing, in an empty global scope', () => {
    expect(browserSupport({})).toEqual({
      opfs: false,
      writableFiles: false,
      moveFile: false,
      abortSignalAny: false,
      webLocks: false,
      wakeLock: false,
      secureContext: false,
      missing: [
        'opfs',
        'writableFiles',
        'moveFile',
        'abortSignalAny',
        'webLocks',
        'wakeLock',
        'secureContext',
      ],
    });
  });

  it('does not throw on the real global scope of the test runner', () => {
    const support = browserSupport();
    expect(support.opfs).toBe(false);
    expect(support.missing).toContain('opfs');
  });

  describe('each feature removed in turn', () => {
    const removals: ReadonlyArray<[string, (scope: Record<string, unknown>) => void]> = [
      ['opfs', (s) => delete (s.navigator as Record<string, unknown>).storage],
      ['writableFiles', (s) => delete prototypeOf(s).createWritable],
      ['moveFile', (s) => delete prototypeOf(s).move],
      ['abortSignalAny', (s) => delete (s.AbortSignal as Record<string, unknown>).any],
      ['webLocks', (s) => delete (s.navigator as Record<string, unknown>).locks],
      ['wakeLock', (s) => delete (s.navigator as Record<string, unknown>).wakeLock],
      ['secureContext', (s) => (s.isSecureContext = false)],
    ];

    it.each(removals)('%s', (name, remove) => {
      const scope = pageScope();
      remove(scope);
      const support = browserSupport(scope);
      expect(support[name as keyof typeof support]).toBe(false);
      expect(support.missing).toEqual([name]);
      for (const other of Object.keys(everything)) {
        if (other !== name && other !== 'missing') expect(support).toHaveProperty(other, true);
      }
    });
  });

  it('reports no secure context when crypto.subtle is absent', () => {
    const scope = pageScope();
    scope.crypto = {};
    expect(browserSupport(scope)).toMatchObject({
      secureContext: false,
      missing: ['secureContext'],
    });
  });

  it('does not list wakeLock as missing in a worker, which has none', () => {
    const support = browserSupport(workerScope());
    expect(support.wakeLock).toBe(false);
    expect(support.missing).toEqual([]);
  });

  it('still lists the other missing names in a worker', () => {
    const scope = workerScope();
    delete (scope as Record<string, unknown>).AbortSignal;
    expect(browserSupport(scope).missing).toEqual(['abortSignalAny']);
  });

  describe('getters that throw', () => {
    const throwing = (): never => {
      throw new Error('blocked');
    };

    it('reads every top-level global as absent', () => {
      const scope = {};
      for (const key of [
        'navigator',
        'FileSystemFileHandle',
        'AbortSignal',
        'crypto',
        'isSecureContext',
        'WorkerGlobalScope',
      ]) {
        Object.defineProperty(scope, key, { get: throwing });
      }
      expect(browserSupport(scope)).toMatchObject({ opfs: false, secureContext: false });
      expect(browserSupport(scope).missing).toHaveLength(7);
    });

    it('reads a throwing nested property as absent and keeps the others', () => {
      const scope = pageScope();
      Object.defineProperty(scope.navigator, 'storage', { get: throwing });
      Object.defineProperty(prototypeOf(scope), 'move', {
        get: throwing,
      });
      Object.defineProperty(scope.crypto, 'subtle', { get: throwing });
      const support = browserSupport(scope);
      expect(support.missing).toEqual(['opfs', 'moveFile', 'secureContext']);
      expect(support.webLocks).toBe(true);
    });

    it('treats a throwing instanceof check as not a worker', () => {
      const scope = pageScope();
      delete (scope.navigator as Record<string, unknown>).wakeLock;
      scope.WorkerGlobalScope = Object.defineProperty(() => undefined, Symbol.hasInstance, {
        value: throwing,
      });
      expect(browserSupport(scope).missing).toEqual(['wakeLock']);
    });
  });

  it('calls nothing: a wake lock, a lock manager, and a directory are only looked at', () => {
    const calls: string[] = [];
    const scope = pageScope();
    const spy = (name: string) => () => calls.push(name);
    scope.navigator = {
      storage: { getDirectory: spy('getDirectory') },
      locks: { request: spy('locks.request') },
      wakeLock: { request: spy('wakeLock.request') },
    };
    scope.AbortSignal = { any: spy('any') };
    browserSupport(scope);
    expect(calls).toEqual([]);
  });

  it('is plain data: equal after a structured clone and a JSON round trip', () => {
    const support = browserSupport({});
    expect(structuredClone(support)).toEqual(support);
    expect(JSON.parse(JSON.stringify(support))).toEqual(support);
  });
});
