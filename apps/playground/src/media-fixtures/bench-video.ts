import { BufferTarget, CanvasSource, Mp4OutputFormat, Output, QUALITY_MEDIUM } from 'mediabunny';

import { cssColor, patternRects, videoRingColor } from '../fixture-patterns';

export const BENCH_WIDTH = 1920;
export const BENCH_HEIGHT = 1080;
export const BENCH_FRAMES = 300;
export const BENCH_FRAME_RATE = 30;
// High profile, level 4.0.
export const BENCH_CODEC = 'avc1.640028';
const KEY_FRAME_INTERVAL_SECONDS = 2;
const BAR_COUNT = 48;

// Bars that move every frame give the encoder real work, so the decode times are not those of a still picture.
function paintFrame(context: OffscreenCanvasRenderingContext2D, frame: number): void {
  for (const rect of patternRects(BENCH_WIDTH, BENCH_HEIGHT, videoRingColor(frame))) {
    context.fillStyle = cssColor(rect.color);
    context.fillRect(rect.x, rect.y, rect.width, rect.height);
  }
  const barWidth = BENCH_WIDTH / BAR_COUNT;
  for (let bar = 0; bar < BAR_COUNT; bar += 1) {
    const shade = (bar * 37 + frame * 5) % 256;
    context.fillStyle = `rgb(${shade}, ${255 - shade}, ${(shade * 3) % 256})`;
    const x = (bar * barWidth + frame * 7) % BENCH_WIDTH;
    context.fillRect(x, BENCH_HEIGHT * 0.45, barWidth / 2, BENCH_HEIGHT * 0.1);
  }
}

/** A 1920 × 1080 H.264 MP4, 30 frames a second, 10 s, a key frame every 2 s, encoded in memory by Chrome. */
export async function makeBenchVideo(): Promise<Uint8Array<ArrayBuffer>> {
  const target = new BufferTarget();
  const output = new Output({ format: new Mp4OutputFormat(), target });
  const canvas = new OffscreenCanvas(BENCH_WIDTH, BENCH_HEIGHT);
  const context = canvas.getContext('2d');
  if (context === null) throw new Error('no 2D context for the benchmark video');
  const source = new CanvasSource(canvas, {
    codec: 'avc',
    quality: QUALITY_MEDIUM,
    fullCodecString: BENCH_CODEC,
    keyFrameInterval: KEY_FRAME_INTERVAL_SECONDS,
  });
  output.addVideoTrack(source, { frameRate: BENCH_FRAME_RATE });

  await output.start();
  for (let frame = 0; frame < BENCH_FRAMES; frame += 1) {
    paintFrame(context, frame);
    await source.add(frame / BENCH_FRAME_RATE, 1 / BENCH_FRAME_RATE);
  }
  source.close();
  await output.finalize();

  if (target.buffer === null) throw new Error('the muxer wrote no file');
  return new Uint8Array(target.buffer);
}
