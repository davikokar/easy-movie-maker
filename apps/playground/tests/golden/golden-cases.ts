export interface GoldenCase {
  fixture: string;
  times: readonly number[];
}

const every = (first: number, step: number, count: number): number[] =>
  Array.from({ length: count }, (_, index) => first + index * step);

// A clip's first, middle, and last microsecond; the Pan & Zoom fixtures have clips of 2 s back to back.
const CLIP_US = 2_000_000;
const clipTimes = (clips: number): number[] =>
  Array.from({ length: clips }, (_, index) => [
    index * CLIP_US,
    index * CLIP_US + CLIP_US / 2,
    (index + 1) * CLIP_US - 1,
  ]).flat();

export const GOLDEN_CASES: readonly GoldenCase[] = [
  { fixture: 'black-16x9', times: [0] },
  { fixture: 'white-4x3', times: [0] },
  { fixture: 'missing-photos', times: [2_500_000] },
  { fixture: 'fit-16x9', times: every(500_000, 1_000_000, 8) },
  { fixture: 'fill-4x3', times: every(500_000, 1_000_000, 8) },
  { fixture: 'fit-4x3', times: [500_000, 5_500_000] },
  { fixture: 'fill-16x9', times: [500_000, 5_500_000] },
  { fixture: 'fit-16x9-white', times: [500_000, 1_500_000] },
  { fixture: 'video-rotations', times: every(1_000_000, 2_000_000, 6) },
  { fixture: 'oversize', times: [500_000] },
  { fixture: 'unavailable', times: [500_000, 1_500_000, 2_500_000] },
  { fixture: 'panzoom-fit-16x9', times: clipTimes(4) },
  { fixture: 'panzoom-fill-4x3', times: clipTimes(3) },
  { fixture: 'transition-crossfade', times: [0, 500_000, 2_500_000, 4_000_000] },
  {
    fixture: 'transition-panzoom',
    times: [1_250_000, 1_500_000, 1_999_999, 3_250_000, 3_500_000, 3_999_999],
  },
  { fixture: 'transition-video', times: [1_625_000, 1_750_000, 3_250_000] },
  { fixture: 'unknown-presets', times: [500_000, 1_500_000] },
  { fixture: 'engine-unknown-presets', times: [500_000, 1_500_000] },
  { fixture: 'engine-video-limits', times: [1_600_000, 1_875_000, 1_999_999] },
];
