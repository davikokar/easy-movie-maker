import type { MediaReader } from '@moviemaker/platform';
import {
  ADTS,
  CustomSource,
  FLAC,
  Input,
  MATROSKA,
  MP3,
  MP4,
  OGG,
  QTFF,
  WAVE,
  WEBM,
} from 'mediabunny';

import { ContainerReadError } from './container';
import type { OpenContainer } from './container';

const CACHE_BYTES = 8 * 1_048_576;

// Never ALL_FORMATS: HLS resolves further files by path, and MPEG-TS is not a camera or music format here.
const FORMATS = [MP4, QTFF, MATROSKA, WEBM, MP3, WAVE, ADTS, FLAC, OGG];

/** Opens a container over range reads of `reader`; `signal` aborting disposes the input and cancels its reads. */
export function openContainer(reader: MediaReader, signal: AbortSignal | undefined): OpenContainer {
  let disposed = false;

  const source = new CustomSource({
    getSize: () => reader.size,
    async read(start, end) {
      if (disposed) {
        throw new ContainerReadError({ code: 'aborted', message: 'The container was disposed' });
      }
      const result = await reader.read(start, end, signal && { signal });
      if (!result.ok) throw new ContainerReadError(result.failure);
      return result.value;
    },
    prefetchProfile: 'network',
    maxCacheSize: CACHE_BYTES,
  });
  const input = new Input({ formats: FORMATS, source });

  function dispose(): void {
    disposed = true;
    signal?.removeEventListener('abort', dispose);
    input.dispose();
  }
  if (signal?.aborted) dispose();
  else signal?.addEventListener('abort', dispose, { once: true });

  return {
    canRead: () => input.canRead(),
    getMimeType: () => input.getMimeType(),
    getPrimaryVideoTrack: () => input.getPrimaryVideoTrack(),
    getPrimaryAudioTrack: () => input.getPrimaryAudioTrack(),
    dispose,
  };
}
