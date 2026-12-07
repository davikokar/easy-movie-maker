import type { FrameSource, SourceFrame } from '@moviemaker/engine';

const FIXTURE_PREFIX = 'fixture:';

/** A source starting `fixture:` is drawn in code; any other is a file the media frame source decodes. */
export function createFrameSourceRouter(sources: {
  readonly fixture: FrameSource;
  readonly media: FrameSource;
}): FrameSource {
  return {
    frame: (request) =>
      (request.media.source.startsWith(FIXTURE_PREFIX) ? sources.fixture : sources.media).frame(
        request,
      ),
  };
}

export interface FrameCounts {
  /** Frames the source gave the engine. */
  readonly handedOut: number;
  /** Of those, the ones the engine has closed. */
  readonly closed: number;
}

/** Counts the frames a source hands out and the closes that follow, to show the engine leaks none. */
export function countFrames(source: FrameSource): {
  readonly source: FrameSource;
  counts(): FrameCounts;
} {
  let handedOut = 0;
  let closed = 0;
  return {
    source: {
      async frame(request) {
        const frame: SourceFrame | undefined = await source.frame(request);
        if (frame === undefined) return undefined;
        handedOut += 1;
        const close = frame.close.bind(frame);
        let counted = false;
        frame.close = () => {
          if (!counted) closed += 1;
          counted = true;
          close();
        };
        return frame;
      },
    },
    counts: () => ({ handedOut, closed }),
  };
}
