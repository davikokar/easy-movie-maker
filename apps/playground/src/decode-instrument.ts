/** Decoders made, how many are still open, and the most that were open at once. */
export interface DecoderCounts {
  readonly created: number;
  readonly live: number;
  readonly peak: number;
}

/** What `instrumentDecoding` counts; every number is read at the moment of the call. */
export interface DecodeInstrument {
  /** Video frames made (by constructor or `clone`) and not yet closed. */
  openFrames(): number;
  /** Frames the decoders output, cloned, or constructed and not yet closed, and the most at once. */
  heldFrames(): { readonly open: number; readonly peak: number };
  /** Bitmaps made by `createImageBitmap` and not yet closed. */
  openBitmaps(): number;
  decoders(): DecoderCounts;
  /** `AudioDecoder`s made, open now, and the most open at once; all 0 on a thread with no `AudioDecoder`. */
  audioDecoders(): DecoderCounts;
  /** Counts a frame the check was handed, in case it did not come through a counted constructor. */
  track(frame: VideoFrame): void;
  restore(): void;
}

interface DecodeGlobals {
  VideoDecoder?: typeof VideoDecoder;
  AudioDecoder?: typeof AudioDecoder;
  VideoFrame?: typeof VideoFrame;
  createImageBitmap?: typeof createImageBitmap;
}

/**
 * Wraps the globals the frame source decodes with, on this thread, until `restore`: a `VideoFrame`
 * is open from its construction or clone until its `close`, a `VideoDecoder` until its state is `closed`.
 */
export function instrumentDecoding(): DecodeInstrument {
  const host = globalThis as unknown as DecodeGlobals;
  const nativeDecoder = host.VideoDecoder;
  const nativeAudioDecoder = host.AudioDecoder;
  const nativeFrame = host.VideoFrame;
  const nativeCreateImageBitmap = host.createImageBitmap;
  if (!nativeDecoder || !nativeFrame || !nativeCreateImageBitmap) {
    throw new Error('this thread has no WebCodecs or createImageBitmap');
  }

  const frames = new Set<VideoFrame>();
  const held = new Set<VideoFrame>();
  let heldPeak = 0;
  const hold = (frame: VideoFrame): void => {
    held.add(frame);
    heldPeak = Math.max(heldPeak, held.size);
  };
  const bitmaps = new Set<ImageBitmap>();
  const decoders = new Set<VideoDecoder>();
  let created = 0;
  let peak = 0;
  const live = (): number => [...decoders].filter((decoder) => decoder.state !== 'closed').length;
  const audioDecoders = new Set<AudioDecoder>();
  let audioCreated = 0;
  let audioPeak = 0;
  const audioLive = (): number =>
    [...audioDecoders].filter((decoder) => decoder.state !== 'closed').length;

  const frameClose = nativeFrame.prototype.close;
  const frameClone = nativeFrame.prototype.clone;
  nativeFrame.prototype.close = function (this: VideoFrame) {
    frames.delete(this);
    held.delete(this);
    frameClose.call(this);
  };
  nativeFrame.prototype.clone = function (this: VideoFrame) {
    const copy = frameClone.call(this);
    frames.add(copy);
    hold(copy);
    return copy;
  };
  const bitmapClose = ImageBitmap.prototype.close;
  ImageBitmap.prototype.close = function (this: ImageBitmap) {
    bitmaps.delete(this);
    bitmapClose.call(this);
  };

  // A proxy keeps `instanceof` and the static methods of the native classes working for Mediabunny.
  host.VideoFrame = new Proxy(nativeFrame, {
    construct(target, args, newTarget) {
      const frame = Reflect.construct(target, args, newTarget) as VideoFrame;
      frames.add(frame);
      hold(frame);
      return frame;
    },
  });
  host.VideoDecoder = new Proxy(nativeDecoder, {
    construct(target, args, newTarget) {
      const [init, ...rest] = args as [VideoDecoderInit, ...unknown[]];
      const counted: VideoDecoderInit = {
        ...init,
        output: (frame) => {
          hold(frame);
          init.output(frame);
        },
      };
      const decoder = Reflect.construct(target, [counted, ...rest], newTarget) as VideoDecoder;
      decoders.add(decoder);
      created += 1;
      peak = Math.max(peak, live());
      return decoder;
    },
  });
  if (nativeAudioDecoder) {
    host.AudioDecoder = new Proxy(nativeAudioDecoder, {
      construct(target, args, newTarget) {
        const decoder = Reflect.construct(target, args, newTarget) as AudioDecoder;
        audioDecoders.add(decoder);
        audioCreated += 1;
        audioPeak = Math.max(audioPeak, audioLive());
        return decoder;
      },
    });
  }
  const countedCreate = async (...args: unknown[]) => {
    const bitmap = await (Reflect.apply(
      nativeCreateImageBitmap,
      globalThis,
      args,
    ) as Promise<ImageBitmap>);
    bitmaps.add(bitmap);
    return bitmap;
  };
  host.createImageBitmap = countedCreate as typeof createImageBitmap;

  return {
    openFrames: () => frames.size,
    heldFrames: () => ({ open: held.size, peak: heldPeak }),
    openBitmaps: () => bitmaps.size,
    decoders: () => ({ created, live: live(), peak }),
    audioDecoders: () => ({ created: audioCreated, live: audioLive(), peak: audioPeak }),
    track: (frame) => frames.add(frame),
    restore() {
      host.VideoDecoder = nativeDecoder;
      host.AudioDecoder = nativeAudioDecoder;
      host.VideoFrame = nativeFrame;
      host.createImageBitmap = nativeCreateImageBitmap;
      nativeFrame.prototype.close = frameClose;
      nativeFrame.prototype.clone = frameClone;
      ImageBitmap.prototype.close = bitmapClose;
    },
  };
}
