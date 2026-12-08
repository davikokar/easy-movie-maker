import type { MediaAccess, MediaReader } from '@moviemaker/platform';
import { createBrowserMediaAccess } from '@moviemaker/platform/browser';
import type { FetchFunction } from '@moviemaker/platform/browser';
import {
  check,
  failedWith,
  sameBytes,
  succeeded,
  throwsUsageError,
} from '@moviemaker/platform/testing';
import type { ContractCase, ContractSuite } from '@moviemaker/platform/testing';

import { fail } from './assertions';
import type { CheckRequest } from './types';

export interface SentRequest {
  readonly path: string;
  readonly range: string | null;
}

export interface HttpSubject {
  readonly access: MediaAccess;
  readonly paths: readonly string[];
  readonly compressiblePath: string;
  /** Each file whole, fetched here and not by the implementation. */
  readonly whole: ReadonlyMap<string, Uint8Array>;
  readonly requests: readonly SentRequest[];
}

export async function httpSubject(request: CheckRequest): Promise<HttpSubject> {
  const { httpPaths: paths, compressiblePath } = request;
  const whole = new Map<string, Uint8Array>();
  for (const path of paths) {
    const response = await fetch(path, { cache: 'no-store' });
    check(response.ok, `the whole-file fetch of ${path} answered ${response.status}`);
    whole.set(path, new Uint8Array(await response.arrayBuffer()));
  }
  const requests: SentRequest[] = [];
  const countingFetch: FetchFunction = (input, init) => {
    requests.push({ path: input, range: new Headers(init.headers).get('Range') });
    return globalThis.fetch(input, init);
  };
  return {
    access: createBrowserMediaAccess({ fetch: countingFetch }),
    paths,
    compressiblePath,
    whole,
    requests,
  };
}

async function eachFile(
  subject: HttpSubject,
  work: (path: string, reader: MediaReader, whole: Uint8Array) => Promise<void>,
): Promise<void> {
  check(subject.paths.length > 0, 'no file to read over HTTP');
  for (const path of subject.paths) {
    const whole = subject.whole.get(path) ?? fail(`${path} was not fetched whole`);
    const reader = succeeded(await subject.access.open(path), `open ${path}`);
    try {
      await work(path, reader, whole);
    } finally {
      reader.close();
    }
  }
}

const refusedLocations = [
  'https://example.com/index.html',
  `${location.origin}/index.html`,
  '//example.com/index.html',
  '/assets/../index.html',
  '/%2e%2e/index.html',
  '/assets/%2E%2E/index.html',
  '/a\\b',
  '/index.html?x=1',
  '/index.html#x',
  '/\u0000x',
  'file:///etc/passwd',
  'opfs:.tmp/x',
  'opfs:data/../x',
  'opfs:data/Upper.bin',
  'index.html',
  '',
];

const httpCases: readonly ContractCase<HttpSubject>[] = [
  {
    name: 'open resolves the size a whole-file fetch gives, from a probe of the first bytes',
    async run(subject) {
      await eachFile(subject, async (path, reader, whole) => {
        check(reader.size === whole.length, `${path}: size ${reader.size}, whole ${whole.length}`);
        const probe = subject.requests.filter((sent) => sent.path === path).at(-1);
        check(probe?.range === 'bytes=0-1', `${path}: the probe asked for ${probe?.range}`);
      });
    },
  },
  {
    name: 'a read resolves the bytes of its range, asked for as exactly that range',
    async run(subject) {
      await eachFile(subject, async (path, reader, whole) => {
        const middle = Math.floor(whole.length / 2);
        const ranges = [
          [0, 1],
          [0, 2],
          [0, whole.length],
          [whole.length - 1, whole.length],
          [1, whole.length - 1],
          [middle, Math.min(middle + 37, whole.length)],
        ] as const;
        for (const [start, end] of ranges) {
          const value = succeeded(await reader.read(start, end), `${path} [${start}, ${end})`);
          sameBytes(value, whole.subarray(start, end), `${path} [${start}, ${end})`);
          const sent = subject.requests.at(-1);
          check(
            sent?.range === `bytes=${start}-${end - 1}`,
            `${path} [${start}, ${end}): the request asked for ${sent?.range}`,
          );
        }
      });
    },
  },
  {
    name: 'every read is a fresh buffer of exactly its range',
    async run(subject) {
      await eachFile(subject, async (path, reader) => {
        const first = succeeded(await reader.read(0, 16), `${path} first read`);
        const second = succeeded(await reader.read(0, 16), `${path} second read`);
        check(first.buffer !== second.buffer, `${path}: two reads share a buffer`);
        check(
          first.byteOffset === 0 && first.buffer.byteLength === 16,
          `${path}: the buffer is not exactly the range`,
        );
      });
    },
  },
  {
    name: 'overlapping reads each resolve their own range',
    async run(subject) {
      await eachFile(subject, async (path, reader, whole) => {
        const size = whole.length;
        const ranges = [
          [0, 100],
          [50, 150],
          [size - 100, size],
          [0, size],
          [100, 101],
          [Math.floor(size / 3), Math.floor(size / 2)],
        ] as const;
        const results = await Promise.all(ranges.map(([start, end]) => reader.read(start, end)));
        results.forEach((result, index) => {
          const [start, end] = ranges[index] ?? fail('no range');
          sameBytes(
            succeeded(result, `${path} overlapping [${start}, ${end})`),
            whole.subarray(start, end),
            `${path} overlapping [${start}, ${end})`,
          );
        });
      });
    },
  },
  {
    name: 'a file the server does not have is not-found, or an HTML page that is no file',
    async run(subject) {
      const missing = `/no-such-file-${crypto.randomUUID()}.bin`;
      // `vite preview` answers a client that accepts HTML with index.html; a media client does not.
      const mediaFetch: FetchFunction = (input, init) =>
        globalThis.fetch(input, {
          ...init,
          headers: { ...Object.fromEntries(new Headers(init.headers)), Accept: 'video/*' },
        });
      failedWith(
        await createBrowserMediaAccess({ fetch: mediaFetch }).open(missing),
        'not-found',
        'open of a missing file',
      );
      failedWith(
        await subject.access.open(missing),
        ['not-found', 'unsupported'],
        'open of a missing file as a page would ask',
      );
    },
  },
  {
    name: 'a compressed answer is unsupported, never misread as bytes',
    async run(subject) {
      const response = await fetch(subject.compressiblePath, { cache: 'no-store' });
      const encoding = response.headers.get('Content-Encoding') ?? 'identity';
      await response.body?.cancel();
      const result = await subject.access.open(subject.compressiblePath);
      if (encoding === 'identity') succeeded(result, 'open of an uncompressed file');
      else failedWith(result, 'unsupported', `open of a ${encoding} file`);
    },
  },
  {
    name: 'another origin, a traversal, and a malformed location are refused without a request',
    async run(subject) {
      for (const refused of refusedLocations) {
        failedWith(
          await subject.access.open(refused),
          'permission-denied',
          `open ${JSON.stringify(refused)}`,
        );
      }
      check(subject.requests.length === 0, `${subject.requests.length} requests were sent`);
    },
  },
  {
    name: 'a signal already aborted gives aborted without a request',
    async run(subject) {
      const path = subject.paths[0] ?? fail('no file');
      failedWith(
        await subject.access.open(path, { signal: AbortSignal.abort() }),
        'aborted',
        'open',
      );
      check(subject.requests.length === 0, `${subject.requests.length} requests were sent`);
    },
  },
  {
    name: 'an abort during a read gives aborted, and the reader still works after it',
    async run(subject) {
      await eachFile(subject, async (path, reader, whole) => {
        const controller = new AbortController();
        const pending = reader.read(0, whole.length, { signal: controller.signal });
        controller.abort();
        failedWith(await pending, 'aborted', `${path} read aborted in flight`);
        sameBytes(
          succeeded(await reader.read(0, 8), `${path} read after an abort`),
          whole.subarray(0, 8),
          `${path} read after an abort`,
        );
      });
    },
  },
  {
    name: 'close resolves a read in flight as aborted, and a later read throws closed',
    async run(subject) {
      await eachFile(subject, async (path, reader, whole) => {
        const pending = reader.read(0, whole.length);
        reader.close();
        failedWith(await pending, 'aborted', `${path} read in flight at close`);
        reader.close();
        await throwsUsageError('closed', () => reader.read(0, 1), `${path} read after close`);
      });
    },
  },
  {
    name: 'a range outside the file throws invalid-range',
    async run(subject) {
      await eachFile(subject, async (path, reader, whole) => {
        const size = whole.length;
        const invalid = [
          [-1, 5],
          [5, 4],
          [0, size + 1],
          [0.5, 5],
          [0, Number.NaN],
        ] as const;
        for (const [start, end] of invalid) {
          await throwsUsageError(
            'invalid-range',
            () => reader.read(start, end),
            `${path} [${start}, ${end})`,
          );
        }
      });
    },
  },
];

export const httpSuite: ContractSuite<HttpSubject> = {
  name: 'MediaAccess over HTTP',
  cases: httpCases,
};
