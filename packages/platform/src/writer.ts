import type { PlatformResult } from './result';

export interface ByteWriter<Closed> {
  /** Writes `data` at byte `position`; a later write may overwrite an earlier one. One write at a
   *  time, else 'busy'; `data` is the caller's again once the promise settles. */
  write(position: number, data: Uint8Array): Promise<PlatformResult<undefined>>;
  /** Resolves once everything written is durable. */
  close(): Promise<PlatformResult<Closed>>;
  /** Removes everything written and leaves any earlier file untouched; idempotent. Loses the race against a
   *  `close` that has begun replacing the name: `close` resolves ok with the whole new file, `abort` after it. */
  abort(): Promise<void>;
}
