import { PlatformUsageError } from '../index';
import type { ByteWriter, PlatformFailure, PlatformResult } from '../index';
import { tick } from './memory-files';

export interface MemoryWriterOptions<Closed> {
  readonly maxBytes: number;
  /** Turns the finished bytes into the file the writer's `close` reports. */
  commit(bytes: Uint8Array<ArrayBuffer>): Closed;
  /** Called after every accepted write with the bytes so far, for a destination that shows a partial file. */
  onWritten?(bytes: Uint8Array<ArrayBuffer>): void;
  /** Called once, when the writer is aborted before it closed. */
  onAbort?(): void;
  /** Asked before each write; a failure refuses it and fails the writer. */
  takeRefusal?(): PlatformFailure | undefined;
}

/** A writer holding its bytes in memory: positioned writes, one at a time, atomic commit on close. */
export function createMemoryWriter<Closed>(
  options: MemoryWriterOptions<Closed>,
): ByteWriter<Closed> {
  let state: 'open' | 'closing' | 'closed' | 'aborted' = 'open';
  let busy = false;
  let failure: PlatformFailure | undefined;
  let buffer = new Uint8Array(0);
  let length = 0;
  let closing: Promise<PlatformResult<Closed>> | undefined;

  const failed = <T>(): PlatformResult<T> => ({ ok: false, failure: failure as PlatformFailure });

  return {
    async write(position, data) {
      if (state !== 'open') throw new PlatformUsageError('closed', 'The writer is closed');
      if (busy) throw new PlatformUsageError('busy', 'A write is already in flight');
      if (!Number.isSafeInteger(position) || position < 0) {
        throw new PlatformUsageError('invalid-range', `Invalid write position ${position}`);
      }
      if (failure) return failed();
      busy = true;
      const copy = data.slice();
      try {
        await tick();
        if (state !== 'open') return { ok: true, value: undefined };
        const refusal = options.takeRefusal?.();
        if (refusal) {
          failure = refusal;
          return failed();
        }
        const end = position + copy.length;
        if (end > options.maxBytes) {
          failure = { code: 'no-space', message: `A file of ${end} bytes is over the limit` };
          return failed();
        }
        if (end > buffer.length) {
          const grown = new Uint8Array(Math.max(end, buffer.length * 2));
          grown.set(buffer.subarray(0, length));
          buffer = grown;
        }
        buffer.set(copy, position);
        length = Math.max(length, end);
        options.onWritten?.(buffer.subarray(0, length));
        return { ok: true, value: undefined };
      } finally {
        busy = false;
      }
    },

    async close() {
      if (state !== 'open') throw new PlatformUsageError('closed', 'The writer is closed');
      if (busy) throw new PlatformUsageError('busy', 'A write is in flight');
      if (failure) return failed();
      state = 'closing';
      closing = (async (): Promise<PlatformResult<Closed>> => {
        await tick();
        // An abort during close wins: nothing is committed.
        if (state !== 'closing') {
          return { ok: false, failure: { code: 'aborted', message: 'The writer was aborted' } };
        }
        state = 'closed';
        return { ok: true, value: options.commit(buffer.slice(0, length)) };
      })();
      return closing;
    },

    async abort() {
      if (state === 'closed' || state === 'aborted') return;
      const wasClosing = state === 'closing';
      state = 'aborted';
      buffer = new Uint8Array(0);
      length = 0;
      options.onAbort?.();
      await tick();
      if (wasClosing) await closing;
    },
  };
}
