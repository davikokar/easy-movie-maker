import type { FrameRequest, FrameSource, SourceFrame } from '@moviemaker/engine';

import {
  FRAME_DURATION_US,
  FIXTURE_SOURCE_NAMES,
  MAGENTA,
  PHOTO_RING,
  PICTURE_SIZES,
  SOLID_PICTURES,
  cssColor,
  patternRects,
  videoRingColor,
} from './fixture-patterns';
import type { PatternRect } from './fixture-patterns';

function paint(width: number, height: number, rects: readonly PatternRect[]): OffscreenCanvas {
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext('2d');
  if (context === null) throw new Error('no 2D context for a fixture picture');
  for (const rect of rects) {
    context.fillStyle = cssColor(rect.color);
    context.fillRect(rect.x, rect.y, rect.width, rect.height);
  }
  return canvas;
}

const sourceNameOf = (source: string): (typeof FIXTURE_SOURCE_NAMES)[number] => {
  const name = FIXTURE_SOURCE_NAMES.find((candidate) => `fixture:${candidate}` === source);
  if (name === undefined) throw new Error(`unknown fixture source ${source}`);
  return name;
};

async function drawFrame(
  name: Exclude<(typeof FIXTURE_SOURCE_NAMES)[number], 'none' | 'error'>,
  request: FrameRequest,
): Promise<SourceFrame> {
  if (name === 'oversize') {
    // Ignores the size hint on purpose; the height follows the width so the clamped strip is the same on every GPU.
    const width = request.maxSize + 1;
    const height = Math.round(width / 32);
    const canvas = paint(width, height, [{ x: 0, y: 0, width, height, color: MAGENTA }]);
    return createImageBitmap(canvas);
  }
  if (name === 'white' || name === 'black') {
    const { width, height, color } = SOLID_PICTURES[name];
    return createImageBitmap(paint(width, height, [{ x: 0, y: 0, width, height, color }]));
  }
  const { width, height } = PICTURE_SIZES[name];
  if (request.kind === 'photo') {
    return createImageBitmap(paint(width, height, patternRects(width, height, PHOTO_RING)));
  }
  const frame = Math.floor(request.sourceTime / FRAME_DURATION_US);
  const canvas = paint(width, height, patternRects(width, height, videoRingColor(frame)));
  return new VideoFrame(canvas, {
    timestamp: frame * FRAME_DURATION_US,
    duration: FRAME_DURATION_US,
  });
}

/** Draws the fixture pictures in code, so no media file is read or checked in. */
export function createFixtureFrameSource(): FrameSource {
  return {
    async frame(request) {
      const name = sourceNameOf(request.media.source);
      if (name === 'none') return undefined;
      if (name === 'error') throw new Error('the fixture source fails on purpose');
      return drawFrame(name, request);
    },
  };
}
