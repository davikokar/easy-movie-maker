import type { Micros } from '@moviemaker/core';
import type { MediaReader } from '@moviemaker/platform';
import {
  ADTS,
  CustomSource,
  EncodedPacketSink,
  FLAC,
  Input,
  MATROSKA,
  MP3,
  MP4,
  OGG,
  QTFF,
  VideoSampleSink,
  WAVE,
  WEBM,
} from 'mediabunny';
import type { InputVideoTrack } from 'mediabunny';

import {
  CONTAINER_READ_MAX_BYTES,
  ContainerReadError,
  ContainerUnsupportedError,
} from './container';
import type { OpenContainer } from './container';
import type { DecodedFrame, FrameCursor, VideoFrames } from './video-frames';

const CACHE_BYTES = 8 * 1_048_576;

// Never ALL_FORMATS: HLS resolves further files by path, and MPEG-TS is not a camera or music format here.
const FORMATS = [MP4, QTFF, MATROSKA, WEBM, MP3, WAVE, ADTS, FLAC, OGG];

/** An `Input` over range reads of `reader`; `signal` aborting disposes it and cancels its reads. */
function openInput(
  reader: MediaReader,
  signal: AbortSignal | undefined,
): { readonly input: Input; readonly dispose: () => void } {
  let disposed = false;

  const source = new CustomSource({
    getSize: () => reader.size,
    async read(start, end) {
      if (disposed) {
        throw new ContainerReadError({ code: 'aborted', message: 'The container was disposed' });
      }
      // A box that declares a huge size makes the library ask for it in one read.
      if (end - start > CONTAINER_READ_MAX_BYTES) {
        throw new ContainerUnsupportedError(
          `The file asks for a single read of ${end - start} bytes, above the ${CONTAINER_READ_MAX_BYTES} byte limit`,
        );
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

  return { input, dispose };
}

/** Opens a container over range reads of `reader`; `signal` aborting disposes the input and cancels its reads. */
export function openContainer(reader: MediaReader, signal: AbortSignal | undefined): OpenContainer {
  const { input, dispose } = openInput(reader, signal);
  return {
    canRead: () => input.canRead(),
    getMimeType: () => input.getMimeType(),
    getPrimaryVideoTrack: () => input.getPrimaryVideoTrack(),
    getPrimaryAudioTrack: () => input.getPrimaryAudioTrack(),
    dispose,
  };
}

const MICROS_PER_SECOND = 1_000_000;

function toMicros(seconds: number): Micros {
  return Math.round(seconds * MICROS_PER_SECOND);
}

/** The decoding calls over the primary video track of `reader`'s file; nothing is read until a call needs it. */
export function openVideoFrames(reader: MediaReader, signal: AbortSignal | undefined): VideoFrames {
  const { input, dispose } = openInput(reader, signal);
  let track: Promise<InputVideoTrack> | undefined;

  function videoTrack(): Promise<InputVideoTrack> {
    track ??= (async () => {
      if (!(await input.canRead())) {
        throw new ContainerUnsupportedError('No reader here knows this file format');
      }
      const primary = await input.getPrimaryVideoTrack();
      if (!primary) throw new ContainerUnsupportedError('The file has no video track');
      return primary;
    })();
    return track;
  }

  function cursor(time: Micros): FrameCursor {
    let samples: ReturnType<VideoSampleSink['samples']> | undefined;
    let closed = false;

    async function next(): Promise<DecodedFrame | undefined> {
      if (closed) return undefined;
      if (!samples) {
        const primary = await videoTrack();
        if (closed) return undefined;
        samples = new VideoSampleSink(primary).samples(time / MICROS_PER_SECOND);
      }
      const step = await samples.next();
      if (step.done) return undefined;
      const sample = step.value;
      try {
        if (closed) return undefined;
        // The engine applies rotation and flip itself (architecture §8.2), so the frame carries none.
        sample.setRotation(0);
        sample.setFlip(false);
        return { frame: sample.toVideoFrame(), timestamp: toMicros(sample.timestamp) };
      } finally {
        sample.close();
      }
    }

    function close(): void {
      if (closed) return;
      closed = true;
      void samples?.return().catch(() => undefined);
    }
    return { next, close };
  }

  return {
    async canDecode() {
      return (await videoTrack()).canDecode();
    },
    async keyTimeAtOrBefore(time) {
      const sink = new EncodedPacketSink(await videoTrack());
      const packet = await sink.getKeyPacket(time / MICROS_PER_SECOND, { metadataOnly: true });
      return packet ? toMicros(packet.timestamp) : undefined;
    },
    cursor,
    dispose,
  };
}
