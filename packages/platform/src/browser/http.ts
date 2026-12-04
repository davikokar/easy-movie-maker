import { checkRange, PlatformUsageError } from '../index';
import type { AbortOptions, MediaReader, PlatformFailure, PlatformResult } from '../index';
import { aborted } from './opfs';

/** What `fetch` is to the reader; a test passes its own. */
export type FetchFunction = (input: string, init: RequestInit) => Promise<Response>;

// Not `bytes=0-0`: some servers read an end of 0 as missing and answer the whole file.
const PROBE_RANGE = 'bytes=0-1';

interface ContentRange {
  readonly first: number;
  readonly last: number;
  readonly total: number;
}

type Sent =
  | { readonly ok: true; readonly response: Response }
  | { readonly ok: false; readonly failure: PlatformFailure };

function fail(
  code: PlatformFailure['code'],
  message: string,
): { ok: false; failure: PlatformFailure } {
  return { ok: false, failure: { code, message } };
}

function statusFailure(status: number): PlatformFailure {
  if (status === 404 || status === 410) return { code: 'not-found', message: `HTTP ${status}` };
  if (status === 401 || status === 403)
    return { code: 'permission-denied', message: `HTTP ${status}` };
  return { code: 'io-error', message: `HTTP ${status}` };
}

function cancelBody(response: Response): void {
  response.body?.cancel().catch(() => undefined);
}

function isEncoded(response: Response): boolean {
  const encoding = response.headers.get('Content-Encoding')?.trim().toLowerCase();
  return encoding !== undefined && encoding !== '' && encoding !== 'identity';
}

function safeNumber(text: string): number | undefined {
  const value = Number(text);
  return Number.isSafeInteger(value) ? value : undefined;
}

function parseContentRange(header: string | null): ContentRange | undefined {
  const match = /^bytes (\d+)-(\d+)\/(\d+)$/.exec(header?.trim() ?? '');
  if (!match) return undefined;
  const first = safeNumber(match[1] as string);
  const last = safeNumber(match[2] as string);
  const total = safeNumber(match[3] as string);
  if (first === undefined || last === undefined || total === undefined) return undefined;
  return first <= last && last < total ? { first, last, total } : undefined;
}

function parseUnsatisfiedTotal(header: string | null): number | undefined {
  const match = /^bytes \*\/(\d+)$/.exec(header?.trim() ?? '');
  return match ? safeNumber(match[1] as string) : undefined;
}

/** A transport error is a failure; anything else thrown is a bug and is rethrown. */
function transportFailure(error: unknown, signal: AbortSignal | undefined): PlatformFailure {
  if (signal?.aborted) return { code: 'aborted', message: 'Aborted during the request' };
  if (error instanceof TypeError || error instanceof DOMException) {
    return { code: 'io-error', message: `${error.name}: ${error.message}` };
  }
  throw error;
}

async function send(
  fetchFn: FetchFunction,
  path: string,
  range: string,
  signal: AbortSignal | undefined,
): Promise<Sent> {
  if (signal?.aborted) return fail('aborted', 'Aborted before the request');
  const init: RequestInit = { headers: { Range: range }, redirect: 'error' };
  if (signal) init.signal = signal;
  try {
    return { ok: true, response: await fetchFn(path, init) };
  } catch (error) {
    return { ok: false, failure: transportFailure(error, signal) };
  }
}

/** The size a probe's answer tells, or why it cannot. */
function probedSize(response: Response): PlatformResult<number> {
  if (response.status === 416) {
    const total = parseUnsatisfiedTotal(response.headers.get('Content-Range'));
    return total === 0
      ? { ok: true, value: 0 }
      : fail('io-error', 'HTTP 416 for the first bytes of a file that is not empty');
  }
  if (response.status === 200) return fail('unsupported', 'The server ignores byte ranges');
  if (response.status !== 206) return { ok: false, failure: statusFailure(response.status) };
  if (isEncoded(response)) return fail('unsupported', 'The server compresses the file');
  const range = parseContentRange(response.headers.get('Content-Range'));
  if (!range) return fail('io-error', 'HTTP 206 without a usable Content-Range');
  return range.first === 0
    ? { ok: true, value: range.total }
    : fail('io-error', 'The answer does not start at byte 0');
}

/** The failure an answer to a read of [start, end) shows, if it shows one. */
function readFailure(
  response: Response,
  start: number,
  end: number,
  size: number,
): PlatformFailure | undefined {
  if (response.status === 416)
    return { code: 'changed', message: 'The file is shorter than at open' };
  if (response.status === 200)
    return { code: 'unsupported', message: 'The server ignores byte ranges' };
  if (response.status !== 206) return statusFailure(response.status);
  if (isEncoded(response))
    return { code: 'unsupported', message: 'The server compresses the file' };
  const range = parseContentRange(response.headers.get('Content-Range'));
  if (!range) return { code: 'io-error', message: 'HTTP 206 without a usable Content-Range' };
  if (range.total !== size) return { code: 'changed', message: 'The file size changed since open' };
  if (range.first !== start)
    return { code: 'io-error', message: 'The answer starts at the wrong byte' };
  if (range.last < end - 1)
    return { code: 'io-error', message: 'The answer stops short of the range' };
  return undefined;
}

/** Takes the first `length` bytes of the body, then cancels it: memory holds the range plus one chunk. */
async function collectBody(
  response: Response,
  length: number,
  signal: AbortSignal,
): Promise<PlatformResult<Uint8Array<ArrayBuffer>>> {
  if (!response.body) return fail('io-error', 'The answer has no body');
  const reader = response.body.getReader();
  const bytes = new Uint8Array(length);
  let filled = 0;
  try {
    while (filled < length) {
      const { done, value } = await reader.read();
      if (signal.aborted) return aborted('Aborted during the read');
      if (done) return fail('io-error', `The body ended after ${filled} of ${length} bytes`);
      const take = Math.min(value.length, length - filled);
      bytes.set(value.subarray(0, take), filled);
      filled += take;
    }
    return { ok: true, value: bytes };
  } catch (error) {
    return { ok: false, failure: transportFailure(error, signal) };
  } finally {
    reader.cancel().catch(() => undefined);
  }
}

async function readRange(
  fetchFn: FetchFunction,
  path: string,
  start: number,
  end: number,
  size: number,
  signal: AbortSignal,
): Promise<PlatformResult<Uint8Array<ArrayBuffer>>> {
  const sent = await send(fetchFn, path, `bytes=${start}-${end - 1}`, signal);
  if (!sent.ok) return sent;
  const failure = readFailure(sent.response, start, end, size);
  if (failure) {
    cancelBody(sent.response);
    return { ok: false, failure };
  }
  return collectBody(sent.response, end - start, signal);
}

function createHttpReader(fetchFn: FetchFunction, path: string, size: number): MediaReader {
  const closing = new AbortController();
  return {
    size,

    async read(start, end, options) {
      if (closing.signal.aborted) throw new PlatformUsageError('closed', 'The reader is closed');
      checkRange(start, end, size);
      const signal = options?.signal;
      if (signal?.aborted) return aborted('Aborted before reading');
      if (start === end) return { ok: true, value: new Uint8Array(0) };
      const stop = signal ? AbortSignal.any([closing.signal, signal]) : closing.signal;
      return readRange(fetchFn, path, start, end, size, stop);
    },

    close() {
      closing.abort();
    },
  };
}

/** Opens a file the page's own origin serves, learning its size from the answer to a probe of the first bytes. */
export async function openHttpFile(
  fetchFn: FetchFunction,
  path: string,
  options?: AbortOptions,
): Promise<PlatformResult<MediaReader>> {
  const sent = await send(fetchFn, path, PROBE_RANGE, options?.signal);
  if (!sent.ok) return sent;
  cancelBody(sent.response);
  const size = probedSize(sent.response);
  return size.ok ? { ok: true, value: createHttpReader(fetchFn, path, size.value) } : size;
}
