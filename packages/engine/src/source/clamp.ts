import type { FrameSize } from './frame-source';

/** S6: a frame within `limit` is kept; otherwise its longer side becomes exactly `limit` and the other keeps the proportion. */
export function clampSize(width: number, height: number, limit: number): FrameSize {
  const longer = Math.max(width, height);
  if (longer <= limit) return { width, height };
  const scaled = (side: number) => Math.max(1, Math.round((side * limit) / longer));
  return width >= height
    ? { width: limit, height: scaled(height) }
    : { width: scaled(width), height: limit };
}
