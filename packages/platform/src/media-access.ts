import type { AbortOptions, PlatformResult } from './result';

/** Range reads of an asset or a stored file. Works on any thread. */
export interface MediaAccess {
  /** `location` is opaque: an asset's last known location, or one a PickedAsset, an AppStore, or
   *  an ExportedFile gave. Learns the size and reads nothing else. */
  open(location: string, options?: AbortOptions): Promise<PlatformResult<MediaReader>>;
}

export interface MediaReader {
  /** In bytes, a safe integer. */
  readonly size: number;
  /** Bytes [start, end): exactly end - start of them, in a fresh buffer the caller owns.
   *  Several reads may be in flight. */
  read(
    start: number,
    end: number,
    options?: AbortOptions,
  ): Promise<PlatformResult<Uint8Array<ArrayBuffer>>>;
  /** Idempotent. Reads in flight resolve 'aborted'; later reads throw 'closed'. */
  close(): void;
}
