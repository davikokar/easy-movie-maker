import { createBrowserAppPaths } from '@moviemaker/platform/browser';

import {
  BENCH_CODEC,
  BENCH_FRAMES,
  BENCH_FRAME_RATE,
  BENCH_HEIGHT,
  BENCH_WIDTH,
  makeBenchVideo,
} from './media-fixtures/bench-video';
import type { BenchAsset, BenchJob, BenchReply, BenchResult } from './decode-benchmark-shared';
import { playBenchVideo } from './decode-benchmark-play';
import type { PlayResult } from './decode-benchmark-play';

export interface BenchVideo extends BenchAsset {
  readonly width: number;
  readonly height: number;
  readonly codec: string;
}

export interface BenchMachine {
  readonly userAgent: string;
  readonly hardwareConcurrency: number;
  readonly deviceMemoryGiB: number | null;
  readonly gpuRenderer: string;
  /** What `VideoDecoder.isConfigSupported` says of the codec at this size, by hardware preference. */
  readonly decoderSupport: Readonly<Record<'prefer-hardware' | 'prefer-software', boolean>>;
}

/** What the Chrome benchmark calls on the page. */
export interface BenchHook {
  /** Encodes the benchmark video in memory and stores it. */
  makeVideo(): Promise<BenchVideo>;
  machine(codec: string, width: number, height: number): Promise<BenchMachine>;
  /** Runs the job in a dedicated worker. */
  run(job: BenchJob): Promise<BenchResult>;
  /** Plays the stored video through the engine worker, as the Play button does, with the media source's own settings. */
  play(location: string, repeats: number): Promise<PlayResult>;
}

async function makeVideo(): Promise<BenchVideo> {
  const bytes = await makeBenchVideo();
  const target = createBrowserAppPaths().store('data');
  const writer = await target.create('bench-1080p.bin');
  if (!writer.ok) throw new Error(`create the benchmark video: ${writer.failure.code}`);
  const written = await writer.value.write(0, bytes);
  if (!written.ok) throw new Error(`write the benchmark video: ${written.failure.code}`);
  const closed = await writer.value.close();
  if (!closed.ok) throw new Error(`close the benchmark video: ${closed.failure.code}`);
  return {
    location: target.location('bench-1080p.bin'),
    size: bytes.length,
    frames: BENCH_FRAMES,
    frameMicros: Math.round(1_000_000 / BENCH_FRAME_RATE),
    width: BENCH_WIDTH,
    height: BENCH_HEIGHT,
    codec: BENCH_CODEC,
  };
}

function gpuRenderer(): string {
  const gl = new OffscreenCanvas(1, 1).getContext('webgl2');
  const info = gl?.getExtension('WEBGL_debug_renderer_info');
  if (!gl || !info) return 'unknown';
  return String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
}

async function machine(codec: string, width: number, height: number): Promise<BenchMachine> {
  const supports = async (hardwareAcceleration: 'prefer-hardware' | 'prefer-software') =>
    (
      await VideoDecoder.isConfigSupported({
        codec,
        codedWidth: width,
        codedHeight: height,
        hardwareAcceleration,
      })
    ).supported === true;
  const memory = (navigator as { deviceMemory?: number }).deviceMemory;
  return {
    userAgent: navigator.userAgent,
    hardwareConcurrency: navigator.hardwareConcurrency,
    deviceMemoryGiB: memory ?? null,
    gpuRenderer: gpuRenderer(),
    decoderSupport: {
      'prefer-hardware': await supports('prefer-hardware'),
      'prefer-software': await supports('prefer-software'),
    },
  };
}

function runInWorker(job: BenchJob): Promise<BenchResult> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./decode-benchmark.worker.ts', import.meta.url), {
      type: 'module',
    });
    worker.addEventListener('message', (event: MessageEvent<BenchReply>) => {
      worker.terminate();
      if ('error' in event.data)
        reject(new Error(`the benchmark worker failed: ${event.data.error}`));
      else resolve(event.data.result);
    });
    worker.addEventListener('error', (event) => {
      worker.terminate();
      reject(new Error(`the benchmark worker failed to run: ${event.message}`));
    });
    worker.postMessage(job);
  });
}

export const benchHook: BenchHook = { makeVideo, machine, run: runInWorker, play: playBenchVideo };
