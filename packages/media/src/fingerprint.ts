import type { Fingerprint } from '@moviemaker/core';
import type { AbortOptions, MediaReader } from '@moviemaker/platform';

import { fromPlatformFailure, mediaFailed, mediaOk } from './result';
import type { MediaResult } from './result';

/** The first, the middle, and the last this many bytes are hashed. */
export const FINGERPRINT_SAMPLE_BYTES = 1_048_576;

/** The byte ranges `[start, end)` that are hashed, in file order, each byte once, none longer than the sample. */
export function sampledRanges(size: number): readonly (readonly [number, number])[] {
  const sample = FINGERPRINT_SAMPLE_BYTES;
  if (size > 3 * sample) {
    const middle = Math.floor((size - sample) / 2);
    return [
      [0, sample],
      [middle, middle + sample],
      [size - sample, size],
    ];
  }
  const ranges: (readonly [number, number])[] = [];
  for (let start = 0; start < size; start += sample) {
    ranges.push([start, Math.min(start + sample, size)]);
  }
  return ranges;
}

/** `fp1-<size>-<SHA-256 hex>` over the sampled bytes alone; a read failure is a result. */
export async function fingerprintReader(
  reader: MediaReader,
  options?: AbortOptions,
): Promise<MediaResult<Fingerprint>> {
  // An insecure context has no `crypto.subtle`; that is a fault of the environment, not a result.
  if (globalThis.crypto?.subtle === undefined) {
    throw new Error('Fingerprints need crypto.subtle, which only a secure context has');
  }
  if (options?.signal?.aborted) return mediaFailed('aborted', 'Aborted before fingerprinting');

  const ranges = sampledRanges(reader.size);
  const sampledLength = ranges.reduce((total, [start, end]) => total + (end - start), 0);
  const sampled = new Uint8Array(sampledLength);
  let offset = 0;
  const reads = ranges.map(([start, end]) => {
    const at = offset;
    offset += end - start;
    return reader.read(start, end, options).then((result) => ({ at, result }));
  });

  for (const { at, result } of await Promise.all(reads)) {
    if (!result.ok) return fromPlatformFailure(result.failure);
    sampled.set(result.value, at);
  }

  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', sampled));
  const hex = Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return mediaOk(`fp1-${reader.size}-${hex}`);
}
