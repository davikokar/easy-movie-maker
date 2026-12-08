import type { AbortOptions, MediaAccess, MediaReader } from '@moviemaker/platform';

import { probeContainer } from './container';
import type { ProbedContainer } from './container';
import { fingerprintReader } from './fingerprint';
import { openContainer } from './mediabunny-input';
import { photoFormatOf, readPhotoHeader } from './photo-header';
import { fromPlatformFailure, mediaFailed, mediaOk } from './result';
import type { MediaResult, ProbedAsset } from './result';

const SIGNATURE_BYTES = 8;

/** A JPEG or PNG signature goes to the photo reader; everything else to the container reader. */
async function probeReader(
  reader: MediaReader,
  options: AbortOptions | undefined,
): Promise<MediaResult<ProbedContainer>> {
  if (reader.size === 0) return mediaFailed('unsupported-media', 'The file is empty');

  const head = await reader.read(0, Math.min(reader.size, SIGNATURE_BYTES), options);
  if (!head.ok) return fromPlatformFailure(head.failure);

  if (photoFormatOf(head.value) !== undefined) {
    const photo = await readPhotoHeader(reader, options);
    if (!photo.ok) return photo;
    const { diagnostics, ...metadata } = photo.value;
    return mediaOk({ media: { kind: 'photo', metadata }, diagnostics });
  }
  return probeContainer(openContainer, reader, options);
}

/** Opens `location` once, probes and fingerprints it, closes it; every expected failure is a result. */
export async function probeAsset(
  access: MediaAccess,
  location: string,
  options?: AbortOptions,
): Promise<MediaResult<ProbedAsset>> {
  // The fingerprint needs it, so an insecure context fails before the location is opened.
  if (globalThis.crypto?.subtle === undefined) {
    throw new Error('Fingerprints need crypto.subtle, which only a secure context has');
  }
  if (options?.signal?.aborted) return mediaFailed('aborted', 'Aborted before opening');

  const opened = await access.open(location, options);
  if (!opened.ok) return fromPlatformFailure(opened.failure);
  const reader = opened.value;

  try {
    const probed = await probeReader(reader, options);
    if (!probed.ok) return probed;
    const fingerprint = await fingerprintReader(reader, options);
    if (!fingerprint.ok) return fingerprint;
    return mediaOk({
      fingerprint: fingerprint.value,
      size: reader.size,
      media: probed.value.media,
      diagnostics: probed.value.diagnostics,
    });
  } finally {
    reader.close();
  }
}
