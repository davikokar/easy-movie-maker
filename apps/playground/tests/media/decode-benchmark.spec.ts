import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

import { closePage, openPlayground } from './playground';

interface BenchAsset {
  location: string;
  size: number;
  frames: number;
  frameMicros: number;
}

interface BenchVideo extends BenchAsset {
  width: number;
  height: number;
  codec: string;
}

interface Machine {
  userAgent: string;
  hardwareConcurrency: number;
  deviceMemoryGiB: number | null;
  gpuRenderer: string;
  decoderSupport: Record<'prefer-hardware' | 'prefer-software', boolean>;
}

interface Latency {
  samples: number;
  medianMs: number;
  p95Ms: number;
  meanMs: number;
  repMedianMs: [number, number];
  hitPercent: number;
  decodersOpened: number;
  failures: number;
  timeouts: number;
  gaveUp: boolean;
}

interface Result {
  sequential: Latency & { framesPerSecond: number };
  random: Latency;
  scrub: Latency;
  interleaved: Latency;
  peakDecoders: number;
  peakCachedFrames: number;
  peakCachedBytes: number;
  peakHeldFrames: number;
}

interface PlayRow extends Omit<Latency, 'decodersOpened' | 'failures' | 'timeouts' | 'gaveUp'> {
  frames: number;
  framesPerSecond: number;
  skipped: number;
}

interface Job {
  asset: BenchAsset;
  maxDecoders: number;
  framesBehind: number;
  framesAhead: number;
  cacheBytes: number;
  repeats: number;
}

interface ProbedVideo {
  result: {
    ok: boolean;
    value?: {
      media: {
        metadata: {
          width: number;
          height: number;
          duration: number;
          videoCodec: string;
          frameRate?: { num: number; den: number };
        };
      };
    };
  };
}

interface Host {
  moviemakerPlayground?: {
    media?: {
      storeMedia(name: string, base64: string): Promise<string>;
      probeMedia(
        request: { location: string; abort: 'none' },
        where: 'worker',
      ): Promise<ProbedVideo>;
    };
    bench?: {
      makeVideo(): Promise<BenchVideo>;
      machine(codec: string, width: number, height: number): Promise<Machine>;
      run(job: Job): Promise<Result>;
      play(location: string, repeats: number): Promise<PlayRow>;
    };
  };
}

interface Row {
  decoders: number;
  framesBehind: number;
  framesAhead: number;
  cacheMiB: number;
  result: Result;
}

interface Material {
  name: string;
  video: BenchVideo;
  machine: Machine;
  rows: Row[];
  play: PlayRow;
}

const MIB = 1_048_576;
const DECODERS = [1, 2] as const;
// Up to the cap of five frames per decoder; the source clamps larger windows.
const WINDOWS = [
  [0, 0],
  [1, 1],
  [2, 2],
] as const;
const DEFAULT_CACHE_MIB = 64;
const OUTPUT_FOLDER = resolve(import.meta.dirname, '../../test-results');
// Playwright's own limit is off: a run takes as long as the repetitions need.
const NO_TIMEOUT = 0;

const repeats = Number(process.env['MOVIEMAKER_DECODE_BENCHMARK_REPEATS'] ?? '3');
const phonePath = process.env['MOVIEMAKER_PHONE_VIDEO'];

let page: Page;

// File level, so an ordinary run neither opens a page nor builds the video.
test.skip(
  process.env['MOVIEMAKER_DECODE_BENCHMARK'] !== '1',
  'set MOVIEMAKER_DECODE_BENCHMARK=1 to run the benchmark; it is not part of the gate',
);

test.beforeAll(async ({ browser }) => {
  page = await openPlayground(browser);
  await page.waitForFunction(() => {
    const hooks = (globalThis as Host).moviemakerPlayground;
    return hooks?.media !== undefined && hooks.bench !== undefined;
  });
});

test.afterAll(async () => {
  await closePage(page as Page | undefined);
});

async function machineOf(video: BenchVideo): Promise<Machine> {
  return page.evaluate(
    async ([codec, width, height]) => {
      const bench = (globalThis as Host).moviemakerPlayground?.bench;
      if (bench === undefined) throw new Error('the playground has no benchmark hook');
      return bench.machine(codec, width, height);
    },
    [video.codec, video.width, video.height] as const,
  );
}

async function makeBenchVideo(): Promise<BenchVideo> {
  return page.evaluate(async () => {
    const bench = (globalThis as Host).moviemakerPlayground?.bench;
    if (bench === undefined) throw new Error('the playground has no benchmark hook');
    return bench.makeVideo();
  });
}

async function storePhoneVideo(path: string): Promise<BenchVideo> {
  const bytes = readFileSync(path);
  const location = await page.evaluate(
    async ([name, data]) => {
      const media = (globalThis as Host).moviemakerPlayground?.media;
      if (media === undefined) throw new Error('the playground has no media check');
      return media.storeMedia(name, data);
    },
    ['bench-phone.bin', bytes.toString('base64')] as const,
  );
  const probed = await page.evaluate(async (at) => {
    const media = (globalThis as Host).moviemakerPlayground?.media;
    if (media === undefined) throw new Error('the playground has no media check');
    return media.probeMedia({ location: at, abort: 'none' }, 'worker');
  }, location);
  const metadata = probed.result.value?.media.metadata;
  if (metadata === undefined) throw new Error('the phone video could not be probed');
  const rate = metadata.frameRate ?? { num: 30, den: 1 };
  const frameMicros = Math.round((1_000_000 * rate.den) / rate.num);
  return {
    location,
    size: bytes.length,
    frames: Math.floor(metadata.duration / frameMicros),
    frameMicros,
    width: metadata.width,
    height: metadata.height,
    codec: metadata.videoCodec,
  };
}

async function playOf(video: BenchVideo): Promise<PlayRow> {
  return page.evaluate(
    async ([location, times]) => {
      const bench = (globalThis as Host).moviemakerPlayground?.bench;
      if (bench === undefined) throw new Error('the playground has no benchmark hook');
      return bench.play(location, times);
    },
    [video.location, repeats] as const,
  );
}

async function runJob(job: Job): Promise<Result> {
  return page.evaluate(async (jobToRun) => {
    const bench = (globalThis as Host).moviemakerPlayground?.bench;
    if (bench === undefined) throw new Error('the playground has no benchmark hook');
    return bench.run(jobToRun);
  }, job);
}

function settings(): { decoders: number; window: readonly [number, number]; cacheMiB: number }[] {
  return DECODERS.flatMap((decoders) =>
    WINDOWS.map((window) => ({ decoders, window, cacheMiB: DEFAULT_CACHE_MIB })),
  );
}

async function measure(name: string, video: BenchVideo): Promise<Material> {
  const machine = await machineOf(video);
  const rows: Row[] = [];
  for (const { decoders, window, cacheMiB } of settings()) {
    const [framesBehind, framesAhead] = window;
    const started = Date.now();
    const result = await runJob({
      asset: video,
      maxDecoders: decoders,
      framesBehind,
      framesAhead,
      cacheBytes: cacheMiB * MIB,
      repeats,
    });
    rows.push({ decoders, framesBehind, framesAhead, cacheMiB, result });
    console.log(
      `${name}: ${decoders} decoders, window (${framesBehind}, ${framesAhead}), cache ${cacheMiB} MiB: ${Math.round((Date.now() - started) / 1000)} s`,
    );
  }
  return { name, video, machine, rows, play: await playOf(video) };
}

const ms = (value: number): string => (value < 10 ? value.toFixed(2) : value.toFixed(1));
const pair = (latency: Pick<Latency, 'medianMs' | 'p95Ms'>): string =>
  `${ms(latency.medianMs)} / ${ms(latency.p95Ms)}`;

function table(material: Material): string {
  const { video, machine, rows } = material;
  const lines = [
    `### ${material.name}: ${video.width} x ${video.height}, ${video.codec}, ${video.frames} frames at ${(1_000_000 / video.frameMicros).toFixed(2)} a second, ${(video.size / MIB).toFixed(1)} MiB`,
    '',
    `Chrome and machine: ${machine.userAgent}; ${machine.hardwareConcurrency} logical processors; device memory ${machine.deviceMemoryGiB ?? 'not given'} GiB; GPU ${machine.gpuRenderer}; \`VideoDecoder.isConfigSupported\` hardware ${machine.decoderSupport['prefer-hardware']}, software ${machine.decoderSupport['prefer-software']}.`,
    '',
    `Each setting: one discarded warm-up, then ${repeats} repetitions pooled. Latencies are milliseconds, median / 95th percentile. A hit is a request answered in at most 1 ms. Opened is decoders opened per repetition. Held frames are the decoder outputs, cache clones, and scaled frames not yet closed, at their peak. A scenario that fails 3 requests (each after the source's 10 s timeout) is given up for that setting; its numbers cover the requests made. Failures are all failed requests, and in brackets those the source answered with decode-timeout.`,
    '',
    '| decoders | window | cache MiB | sequential (300) | sequential fps | random seeks (50) | scrub (300) | scrub hits % | two assets (300) | opened seq / rnd / scrub / two | peak decoders / cached frames / held frames / MiB | failures (decode-timeout) |',
    '|---|---|---|---|---|---|---|---|---|---|---|---|',
  ];
  for (const row of rows) {
    const { result } = row;
    const scenarios = [
      ['sequential', result.sequential],
      ['random', result.random],
      ['scrub', result.scrub],
      ['two assets', result.interleaved],
    ] as const;
    const failed = scenarios.reduce((sum, [, scenario]) => sum + scenario.failures, 0);
    const timedOut = scenarios.reduce((sum, [, scenario]) => sum + scenario.timeouts, 0);
    const gaveUp = scenarios.filter(([, scenario]) => scenario.gaveUp).map(([name]) => name);
    const failures =
      gaveUp.length === 0
        ? `${failed} (${timedOut})`
        : `${failed} (${timedOut}), gave up: ${gaveUp.join(', ')}`;
    lines.push(
      `| ${row.decoders} | (${row.framesBehind}, ${row.framesAhead}) | ${row.cacheMiB} | ${pair(result.sequential)} | ${result.sequential.framesPerSecond.toFixed(1)} | ${pair(result.random)} | ${pair(result.scrub)} | ${result.scrub.hitPercent.toFixed(0)} | ${pair(result.interleaved)} | ${[result.sequential, result.random, result.scrub, result.interleaved].map((scenario) => scenario.decodersOpened.toFixed(1)).join(' / ')} | ${result.peakDecoders} / ${result.peakCachedFrames} / ${result.peakHeldFrames} / ${(result.peakCachedBytes / MIB).toFixed(1)} | ${failures} |`,
    );
  }
  const { play } = material;
  lines.push(
    '',
    `Play: the engine worker draws the video as a one-clip plan, 640 x 360, the next render posted after the last one answered, the media source's own default settings; ${play.frames} renders after the first, ${repeats} repetitions pooled after one discarded.`,
    '',
    '| Play frames per second | render ms, median / 95th percentile | renders skipped |',
    '|---|---|---|',
    `| ${play.framesPerSecond.toFixed(1)} | ${pair(play)} | ${play.skipped} |`,
  );
  return lines.join('\n');
}

test('decode benchmark: latency, cache hits, and decoders for the frame source, on this machine', async () => {
  test.setTimeout(NO_TIMEOUT);
  expect(Number.isInteger(repeats) && repeats >= 1).toBe(true);

  const materials: Material[] = [];
  materials.push(await measure('benchmark video', await makeBenchVideo()));
  if (phonePath !== undefined && phonePath !== '') {
    materials.push(await measure('phone video', await storePhoneVideo(phonePath)));
  }

  const markdown = materials.map(table).join('\n\n');
  mkdirSync(OUTPUT_FOLDER, { recursive: true });
  writeFileSync(resolve(OUTPUT_FOLDER, 'decode-benchmark.md'), `${markdown}\n`);
  const json = JSON.stringify({ repeats, materials }, null, 2);
  writeFileSync(resolve(OUTPUT_FOLDER, 'decode-benchmark.json'), `${json}\n`);
  console.log(`\n${markdown}\n`);
  test.info().annotations.push({ type: 'benchmark', description: JSON.stringify(materials) });

  for (const material of materials) {
    expect(material.rows).toHaveLength(settings().length);
    for (const row of material.rows) expect(row.result.sequential.samples).toBeGreaterThan(0);
  }
});
