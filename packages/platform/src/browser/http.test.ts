import { describe, expect, it, vi } from 'vitest';

import { PlatformUsageError } from '../index';
import type { MediaReader, PlatformResult, PlatformUsageErrorCode } from '../index';
import { createBrowserMediaAccess } from './index';
import type { FetchFunction } from './index';

// ----- A fake origin: serves byte ranges like a static file server, and misbehaves on request -----

// 'ranges' answers as the standard says; 'sirv' reads an end of 0 as missing (Vite's server);
// 'ignore' answers 200 with the whole file whatever the range.
type Mode = 'ranges' | 'sirv' | 'ignore';

interface Request {
  path: string;
  range: string | null;
  redirect: RequestRedirect | undefined;
}

function abortError(): DOMException {
  return new DOMException('Aborted by the fake', 'AbortError');
}

function makeFakeServer(files: Record<string, Uint8Array<ArrayBuffer>>) {
  const control = {
    mode: 'ranges' as Mode,
    chunk: 4,
    holdFetch: false,
    networkError: false,
    stallAfter: Number.POSITIVE_INFINITY,
    encoding: undefined as string | undefined,
    respond: undefined as
      ((range: string, signal: AbortSignal | undefined) => Response | undefined) | undefined,
    requests: [] as Request[],
    pulled: 0,
    cancelled: 0,
  };

  // A body that hands out `chunk` bytes per pull, never ahead of the reader, counting what it handed out.
  function bodyOf(bytes: Uint8Array<ArrayBuffer>, signal: AbortSignal | undefined) {
    let at = 0;
    return new ReadableStream<Uint8Array>(
      {
        start(controller) {
          signal?.addEventListener('abort', () => controller.error(abortError()), { once: true });
        },
        pull(controller) {
          if (control.pulled >= control.stallAfter) return new Promise<void>(() => undefined);
          const piece = bytes.slice(at, at + control.chunk);
          at += piece.length;
          control.pulled += piece.length;
          if (piece.length > 0) controller.enqueue(piece);
          if (at >= bytes.length) controller.close();
          return undefined;
        },
        cancel() {
          control.cancelled += 1;
        },
      },
      { highWaterMark: 0 },
    );
  }

  const fetch: FetchFunction = async (path, init) => {
    const range = new Headers(init.headers).get('Range');
    control.requests.push({ path, range, redirect: init.redirect });
    const signal = init.signal ?? undefined;
    if (signal?.aborted) throw abortError();
    if (control.networkError) throw new TypeError('Failed to fetch');
    if (control.holdFetch) {
      await new Promise<never>((_resolve, reject) => {
        signal?.addEventListener('abort', () => reject(abortError()), { once: true });
      });
    }
    const custom = control.respond?.(range ?? '', signal);
    if (custom) return custom;
    const bytes = files[path];
    if (!bytes) return new Response(null, { status: 404 });
    const headers: Record<string, string> = control.encoding
      ? { 'Content-Encoding': control.encoding }
      : {};
    if (control.mode === 'ignore') {
      return new Response(bodyOf(bytes, signal), { status: 200, headers });
    }
    const match = /^bytes=(\d+)-(\d+)$/.exec(range ?? '');
    if (!match) return new Response(bodyOf(bytes, signal), { status: 200, headers });
    const first = Number(match[1]);
    let last = Number(match[2]);
    if (control.mode === 'sirv') last = last || bytes.length - 1;
    if (first >= bytes.length) {
      return new Response(null, {
        status: 416,
        headers: { 'Content-Range': `bytes */${bytes.length}` },
      });
    }
    last = Math.min(last, bytes.length - 1);
    headers['Content-Range'] = `bytes ${first}-${last}/${bytes.length}`;
    return new Response(bodyOf(bytes.subarray(first, last + 1), signal), { status: 206, headers });
  };

  return { files, control, fetch };
}

function pattern(length: number, seed = 1): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(length);
  for (let index = 0; index < length; index += 1) bytes[index] = (index * 31 + seed * 7 + 1) & 0xff;
  return bytes;
}

const PATH = '/media/clip.bin';
const SIZE = 37;

function setup(size = SIZE) {
  const server = makeFakeServer({ [PATH]: pattern(size) });
  const access = createBrowserMediaAccess({ fetch: server.fetch });
  return { server, access };
}

function value<T>(result: PlatformResult<T>): T {
  if (!result.ok) throw new Error(`failed with ${result.failure.code}: ${result.failure.message}`);
  return result.value;
}

function codeOf(result: PlatformResult<unknown>): string {
  return result.ok ? 'ok' : result.failure.code;
}

const usageError = (code: PlatformUsageErrorCode) =>
  expect.objectContaining({ name: PlatformUsageError.name, code });

async function opened(size = SIZE) {
  const context = setup(size);
  const reader = value(await context.access.open(PATH));
  context.server.control.requests.length = 0;
  context.server.control.pulled = 0;
  context.server.control.cancelled = 0;
  return { ...context, reader };
}

function partial(contentRange: string | null, body: Uint8Array<ArrayBuffer>): Response {
  return new Response(body, {
    status: 206,
    headers: contentRange === null ? {} : { 'Content-Range': contentRange },
  });
}

// ----- open -----

describe('open over HTTP', () => {
  it('learns the size from the Content-Range of a probe of the first two bytes', async () => {
    const { server, access } = setup(100);

    const reader = value(await access.open(PATH));

    expect(reader.size).toBe(100);
    expect(server.control.requests).toEqual([
      { path: PATH, range: 'bytes=0-1', redirect: 'error' },
    ]);
  });

  it('reads no body: the probe answer is cancelled unread', async () => {
    const { server, access } = setup(100);

    value(await access.open(PATH));

    expect(server.control.pulled).toBe(0);
    expect(server.control.cancelled).toBe(1);
  });

  it('learns the size from a server that reads an end of 0 as missing', async () => {
    const { server, access } = setup(100);
    server.control.mode = 'sirv';
    server.control.chunk = 1000;

    expect(value(await access.open(PATH)).size).toBe(100);
    expect(server.control.pulled).toBe(0);
  });

  it('opens a file of one byte', async () => {
    const { access } = setup(1);

    expect(value(await access.open(PATH)).size).toBe(1);
  });

  it('opens an empty file, which answers 416 with a total of 0, as size 0', async () => {
    const { access } = setup(0);

    expect(value(await access.open(PATH)).size).toBe(0);
  });

  it('answers a 200 to the probe as unsupported and cancels the body unread', async () => {
    const { server, access } = setup(1000);
    server.control.mode = 'ignore';

    expect(codeOf(await access.open(PATH))).toBe('unsupported');
    expect(server.control.pulled).toBe(0);
    expect(server.control.cancelled).toBe(1);
  });

  it.each(['gzip', 'br', 'deflate'])(
    'answers Content-Encoding %s as unsupported',
    async (encoding) => {
      const { server, access } = setup();
      server.control.encoding = encoding;

      expect(codeOf(await access.open(PATH))).toBe('unsupported');
    },
  );

  it('accepts Content-Encoding identity', async () => {
    const { server, access } = setup();
    server.control.encoding = 'identity';

    expect(value(await access.open(PATH)).size).toBe(SIZE);
  });

  it.each([
    [404, 'not-found'],
    [410, 'not-found'],
    [401, 'permission-denied'],
    [403, 'permission-denied'],
    [500, 'io-error'],
    [503, 'io-error'],
    [204, 'io-error'],
  ])('answers HTTP %i as %s', async (status, code) => {
    const { server, access } = setup();
    server.control.respond = () => new Response(null, { status });

    expect(codeOf(await access.open(PATH))).toBe(code);
  });

  it('answers a missing file as not-found', async () => {
    const { access } = setup();

    expect(codeOf(await access.open('/media/other.bin'))).toBe('not-found');
  });

  it.each([
    ['no Content-Range', null],
    ['a malformed Content-Range', 'bytes 0-1'],
    ['a Content-Range in another unit', 'items 0-1/10'],
    ['an unknown total', 'bytes 0-1/*'],
    ['a total beyond the safe integers', 'bytes 0-1/9007199254740993'],
    ['a range past its total', 'bytes 0-5/3'],
    ['a first byte other than 0', 'bytes 1-1/10'],
  ])('answers a 206 with %s as io-error', async (_label, contentRange) => {
    const { server, access } = setup();
    server.control.respond = () => partial(contentRange, new Uint8Array(2));

    expect(codeOf(await access.open(PATH))).toBe('io-error');
  });

  it('answers a 416 for a file that is not empty as io-error', async () => {
    const { server, access } = setup();
    server.control.respond = () =>
      new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */5' } });

    expect(codeOf(await access.open(PATH))).toBe('io-error');
  });

  it('answers a network error as io-error', async () => {
    const { server, access } = setup();
    server.control.networkError = true;

    expect(codeOf(await access.open(PATH))).toBe('io-error');
  });

  it('rethrows what is not a transport error, since that is a bug', async () => {
    const access = createBrowserMediaAccess({
      fetch: () => Promise.reject(new Error('a bug')),
    });

    await expect(access.open(PATH)).rejects.toThrow('a bug');
  });

  it('answers an already aborted signal as aborted with no request', async () => {
    const { server, access } = setup();

    expect(codeOf(await access.open(PATH, { signal: AbortSignal.abort() }))).toBe('aborted');
    expect(server.control.requests).toEqual([]);
  });

  it('answers an abort while the request is out as aborted', async () => {
    const { server, access } = setup();
    server.control.holdFetch = true;
    const controller = new AbortController();

    const pending = access.open(PATH, { signal: controller.signal });
    controller.abort();

    expect(codeOf(await pending)).toBe('aborted');
  });

  it.each([
    ['another origin', 'https://elsewhere.invalid/secret.bin'],
    ['a protocol-relative URL', '//elsewhere.invalid/secret.bin'],
    ['a dot-dot path', '/media/../secret.bin'],
    ['a query', '/media/clip.bin?x=1'],
    ['a relative path', 'media/clip.bin'],
  ])('refuses %s with permission-denied, before any request', async (_label, location) => {
    const { server, access } = setup();

    expect(codeOf(await access.open(location))).toBe('permission-denied');
    expect(server.control.requests).toEqual([]);
  });

  it('uses the global fetch when none is given', async () => {
    const { server } = setup();
    vi.stubGlobal('fetch', server.fetch);
    try {
      expect(value(await createBrowserMediaAccess().open(PATH)).size).toBe(SIZE);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

// ----- read -----

describe('read over HTTP', () => {
  it.each([
    [0, 1],
    [0, 2],
    [0, SIZE],
    [1, 2],
    [3, 10],
    [SIZE - 1, SIZE],
    [SIZE - 5, SIZE],
    [10, 11],
  ])('resolves exactly the bytes [%i, %i)', async (start, end) => {
    const { server, reader } = await opened();

    const bytes = value(await reader.read(start, end));

    expect([...bytes]).toEqual([...pattern(SIZE).subarray(start, end)]);
    expect(server.control.requests).toEqual([
      { path: PATH, range: `bytes=${start}-${end - 1}`, redirect: 'error' },
    ]);
  });

  it.each([1, 3, 4, 100])(
    'gathers a range from a body that arrives in chunks of %i',
    async (chunk) => {
      const { server, reader } = await opened();
      server.control.chunk = chunk;

      expect([...value(await reader.read(5, 30))]).toEqual([...pattern(SIZE).subarray(5, 30)]);
    },
  );

  it('resolves an empty array for start = end with no request, also at the end', async () => {
    const { server, reader } = await opened();

    expect(value(await reader.read(7, 7)).length).toBe(0);
    expect(value(await reader.read(SIZE, SIZE)).length).toBe(0);
    expect(server.control.requests).toEqual([]);
  });

  it('gives a fresh buffer of exactly the range that the caller owns', async () => {
    const { reader } = await opened();

    const first = value(await reader.read(2, 12));
    const second = value(await reader.read(2, 12));
    first.fill(0);

    expect(first.buffer.byteLength).toBe(10);
    expect(first.byteOffset).toBe(0);
    expect(first.buffer).not.toBe(second.buffer);
    expect([...second]).toEqual([...pattern(SIZE).subarray(2, 12)]);
  });

  it('reads overlapping ranges in flight together, each its own bytes', async () => {
    const { reader } = await opened();
    const ranges = [
      [0, 20],
      [10, 30],
      [5, 6],
      [20, SIZE],
    ] as const;

    const results = await Promise.all(ranges.map(([start, end]) => reader.read(start, end)));

    results.forEach((result, index) => {
      const [start, end] = ranges[index] as readonly [number, number];
      expect([...value(result)]).toEqual([...pattern(SIZE).subarray(start, end)]);
    });
  });

  it.each([
    ['a negative start', -1, 2],
    ['a fractional start', 0.5, 2],
    ['a fractional end', 0, 1.5],
    ['NaN', Number.NaN, 2],
    ['an end past the size', 0, SIZE + 1],
    ['a start past the end', 5, 3],
    ['a start past the size', SIZE + 1, SIZE + 1],
  ])('throws invalid-range for %s, before any request', async (_label, start, end) => {
    const { server, reader } = await opened();

    await expect(reader.read(start, end)).rejects.toEqual(usageError('invalid-range'));
    expect(server.control.requests).toEqual([]);
  });

  it('takes only the range from a server that answers the whole file from a range of [0, 1)', async () => {
    const { server, reader } = await opened(1000);
    server.control.mode = 'sirv';
    server.control.chunk = 10;

    const bytes = value(await reader.read(0, 1));

    expect([...bytes]).toEqual([...pattern(1000).subarray(0, 1)]);
    expect(server.control.pulled).toBeLessThanOrEqual(1 + server.control.chunk);
    expect(server.control.cancelled).toBe(1);
  });

  it('takes only the range from a 206 whose body is longer than asked', async () => {
    const { server, reader } = await opened(1000);
    const whole = pattern(1000);
    server.control.respond = () => partial('bytes 2-999/1000', whole.slice(2));

    const bytes = value(await reader.read(2, 7));

    expect(bytes.length).toBe(5);
    expect([...bytes]).toEqual([...whole.subarray(2, 7)]);
  });

  it('answers a 200 to a range request as unsupported and cancels the body unread', async () => {
    const { server, reader } = await opened(1000);
    server.control.mode = 'ignore';

    expect(codeOf(await reader.read(10, 20))).toBe('unsupported');
    expect(server.control.pulled).toBe(0);
    expect(server.control.cancelled).toBe(1);
  });

  it('answers Content-Encoding on a range as unsupported', async () => {
    const { server, reader } = await opened();
    server.control.encoding = 'gzip';

    expect(codeOf(await reader.read(0, 5))).toBe('unsupported');
  });

  it('answers a total that differs from the size at open as changed, and cancels the body', async () => {
    const { server, reader } = await opened(100);
    server.files[PATH] = pattern(120);
    server.control.chunk = 1000;

    expect(codeOf(await reader.read(0, 5))).toBe('changed');
    expect(server.control.pulled).toBe(0);
  });

  it('answers a file that shrank below the range as changed (416)', async () => {
    const { server, reader } = await opened(100);
    server.files[PATH] = pattern(10);

    expect(codeOf(await reader.read(50, 60))).toBe('changed');
  });

  it('answers a file that was removed as not-found', async () => {
    const { server, reader } = await opened();
    delete server.files[PATH];

    expect(codeOf(await reader.read(0, 5))).toBe('not-found');
  });

  it.each([
    ['no Content-Range', null],
    ['a malformed Content-Range', 'bytes 5-9'],
    ['an unknown total', 'bytes 5-9/*'],
    ['a different first byte', `bytes 6-9/${SIZE}`],
    ['a last byte short of the range', `bytes 5-8/${SIZE}`],
  ])('answers a 206 with %s as io-error', async (_label, contentRange) => {
    const { server, reader } = await opened();
    server.control.respond = () => partial(contentRange, pattern(5));

    expect(codeOf(await reader.read(5, 10))).toBe('io-error');
  });

  it('answers a body that ends before the range is complete as io-error', async () => {
    const { server, reader } = await opened();
    server.control.respond = () => partial(`bytes 5-9/${SIZE}`, pattern(3));

    const result = await reader.read(5, 10);

    expect(codeOf(result)).toBe('io-error');
  });

  it('answers a 206 with no body as io-error', async () => {
    const { server, reader } = await opened();
    server.control.respond = () =>
      new Response(null, { status: 206, headers: { 'Content-Range': `bytes 5-9/${SIZE}` } });

    expect(codeOf(await reader.read(5, 10))).toBe('io-error');
  });

  it.each([
    [500, 'io-error'],
    [403, 'permission-denied'],
  ])('answers HTTP %i as %s', async (status, code) => {
    const { server, reader } = await opened();
    server.control.respond = () => new Response(null, { status });

    expect(codeOf(await reader.read(0, 5))).toBe(code);
  });

  it('answers a network error as io-error', async () => {
    const { server, reader } = await opened();
    server.control.networkError = true;

    expect(codeOf(await reader.read(0, 5))).toBe('io-error');
  });
});

// ----- abort and close -----

describe('aborting and closing over HTTP', () => {
  it('answers an already aborted signal as aborted with no request', async () => {
    const { server, reader } = await opened();

    expect(codeOf(await reader.read(0, 5, { signal: AbortSignal.abort() }))).toBe('aborted');
    expect(server.control.requests).toEqual([]);
  });

  it('answers an abort while the request is out as aborted', async () => {
    const { server, reader } = await opened();
    server.control.holdFetch = true;
    const controller = new AbortController();

    const pending = reader.read(0, 5, { signal: controller.signal });
    controller.abort();

    expect(codeOf(await pending)).toBe('aborted');
  });

  it('answers an abort in the middle of the body as aborted', async () => {
    const { server, reader } = await opened(100);
    server.control.stallAfter = server.control.pulled + 8;
    const controller = new AbortController();

    const pending = reader.read(0, 100, { signal: controller.signal });
    await vi.waitFor(() => expect(server.control.pulled).toBe(8));
    controller.abort();

    expect(codeOf(await pending)).toBe('aborted');
  });

  it('lets a read that follows an aborted one succeed', async () => {
    const { server, reader } = await opened(100);
    server.control.stallAfter = server.control.pulled + 8;
    const controller = new AbortController();
    const pending = reader.read(0, 100, { signal: controller.signal });
    await vi.waitFor(() => expect(server.control.pulled).toBe(8));
    controller.abort();
    await pending;
    server.control.stallAfter = Number.POSITIVE_INFINITY;

    expect([...value(await reader.read(0, 10))]).toEqual([...pattern(100).subarray(0, 10)]);
  });

  it('resolves reads in flight as aborted when the reader closes, and throws closed after', async () => {
    const { server, reader } = await opened(100);
    server.control.stallAfter = server.control.pulled + 8;

    const pending = reader.read(0, 100);
    await vi.waitFor(() => expect(server.control.pulled).toBe(8));
    reader.close();

    expect(codeOf(await pending)).toBe('aborted');
    await expect(reader.read(0, 1)).rejects.toEqual(usageError('closed'));
    await expect(reader.read(3, 3)).rejects.toEqual(usageError('closed'));
  });

  it('closes more than once without harm', async () => {
    const { reader } = await opened();
    const close = (target: MediaReader) => {
      target.close();
      target.close();
    };

    expect(() => close(reader)).not.toThrow();
  });
});
