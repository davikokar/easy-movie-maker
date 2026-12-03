import type { PlatformResult } from './result';

export interface ByteWriter<Closed> {
  /** Writes `data` at byte `position`; a later write may overwrite an earlier one. One write at a
   *  time, else 'busy'; `data` is the caller's again once the promise settles. */
  write(position: number, data: Uint8Array): Promise<PlatformResult<undefined>>;
  /** Resolves once everything written is durable. */
  close(): Promise<PlatformResult<Closed>>;
  /** Removes everything written; idempotent. */
  abort(): Promise<void>;
}
