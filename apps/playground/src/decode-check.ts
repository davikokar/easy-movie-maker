import { runDecodeJob } from './decode-check-shared';
import type { DecodeJob, DecodeReply, DecodeReport } from './decode-check-shared';
import type { BenchHook } from './decode-benchmark';

export type DecodeWhere = 'page' | 'worker';

/** What the Chrome specs call on the page. */
export interface DecodeHook {
  /** Runs the job through a frame source on the page or in a dedicated worker. */
  run(job: DecodeJob, where: DecodeWhere): Promise<DecodeReport>;
}

function runInWorker(job: DecodeJob): Promise<DecodeReport> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./decode-check.worker.ts', import.meta.url), {
      type: 'module',
    });
    worker.addEventListener('message', (event: MessageEvent<DecodeReply>) => {
      worker.terminate();
      if ('error' in event.data) reject(new Error(`the decode worker failed: ${event.data.error}`));
      else resolve(event.data.report);
    });
    worker.addEventListener('error', (event) => {
      worker.terminate();
      reject(new Error(`the decode worker failed to run: ${event.message}`));
    });
    worker.postMessage(job);
  });
}

export function installDecodeHook(): void {
  const host = globalThis as { moviemakerPlayground?: object };
  const decode: DecodeHook = {
    run: (job, where) => (where === 'page' ? runDecodeJob(job) : runInWorker(job)),
  };
  // Mediabunny's encoder and the benchmark video are only for the benchmark spec, so they load when it first calls.
  const bench: BenchHook = {
    makeVideo: async () => (await import('./decode-benchmark')).benchHook.makeVideo(),
    machine: async (codec, width, height) =>
      (await import('./decode-benchmark')).benchHook.machine(codec, width, height),
    run: async (job) => (await import('./decode-benchmark')).benchHook.run(job),
    play: async (location, repeats) =>
      (await import('./decode-benchmark')).benchHook.play(location, repeats),
  };
  host.moviemakerPlayground = { ...host.moviemakerPlayground, decode, bench };
}
