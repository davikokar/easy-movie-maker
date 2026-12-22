import { addAssets, addClips, asAssetId, createCompiler } from '@moviemaker/core';
import type { CommandApplied, CommandResult, EditPlan, Micros, NewAsset } from '@moviemaker/core';
import type { HostMessage, WorkerMessage } from '@moviemaker/engine';
import { isKnownPreset } from '@moviemaker/engine/catalog';

import { summarizeLatencies } from './decode-benchmark-stats';
import type { LatencySummary } from './decode-benchmark-stats';
import { emptyProject } from './fixtures';
import { runProbe } from './media-check-shared';
import { FRAME_STEP_US, nextStepTime } from './frame-stepper';

/** Play stops after this many frames, so a long phone video does not make the run long. */
const MAX_PLAY_FRAMES = 300;
const CANVAS = { width: 640, height: 360 };

export interface PlayResult extends LatencySummary {
  /** Frames drawn per repetition, not counting the first, which pays for the worker's start-up. */
  readonly frames: number;
  readonly framesPerSecond: number;
  /** Renders the engine skipped, over every repetition. */
  readonly skipped: number;
}

function applied(result: CommandResult): CommandApplied {
  if (!result.ok)
    throw new Error(`a command of the Play plan was rejected: ${result.rejection.code}`);
  return result;
}

async function planOf(location: string): Promise<EditPlan> {
  const { result } = await runProbe({ location, abort: 'none' });
  if (!result.ok) throw new Error(`probe the Play video: ${result.failure.code}`);
  const { media, fingerprint } = result.value;
  let nextId = 0;
  const context = { newId: () => `play-${(nextId += 1)}` };
  const asset: NewAsset = {
    ...media,
    fingerprint,
    fileName: 'play',
    locations: { windows: location },
  };
  const withAsset = applied(
    addAssets(emptyProject('play', { w: 16, h: 9 }, 'black'), [asset], context),
  );
  const assetId = asAssetId(withAsset.created[0] ?? '');
  const withClip = applied(
    addClips(withAsset.project, { at: 0, clips: [{ kind: 'video', assetId }] }, context),
  );
  const compile = createCompiler({
    resolveAsset: () => ({ variant: 'original', source: location }),
    isKnownPreset,
  });
  return compile(withClip.project, 'preview');
}

interface PlayRun {
  readonly latencies: number[];
  readonly seconds: number;
  readonly skipped: number;
}

/** Plays the plan in an engine worker of its own, as the Play button does: each render is posted after the last one answered. */
function playOnce(plan: EditPlan): Promise<PlayRun> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./engine.worker.ts', import.meta.url), { type: 'module' });
    const canvas = new OffscreenCanvas(CANVAS.width, CANVAS.height);
    const end = Math.min(plan.duration, MAX_PLAY_FRAMES * FRAME_STEP_US);
    const latencies: number[] = [];
    let skipped = 0;
    let requestId = 0;
    let t: Micros = 0;
    let postedAt = 0;
    let firstAnswerAt: number | undefined;

    const post = (message: HostMessage, transfer: Transferable[] = []) =>
      worker.postMessage(message, transfer);
    const render = () => {
      requestId += 1;
      postedAt = performance.now();
      post({ type: 'render', requestId, t });
    };
    const finish = (run: PlayRun | Error) => {
      worker.terminate();
      if (run instanceof Error) reject(run);
      else resolve(run);
    };

    worker.addEventListener('error', (event) =>
      finish(new Error(`the engine worker failed to run: ${event.message}`)),
    );
    worker.addEventListener('message', (event: MessageEvent<WorkerMessage>) => {
      const message = event.data;
      if (message.type !== 'frame-ready' && message.type !== 'frame-skipped') return;
      if (message.requestId !== requestId) return;
      const now = performance.now();
      if (firstAnswerAt === undefined) firstAnswerAt = now;
      else latencies.push(now - postedAt);
      if (message.type === 'frame-skipped') skipped += 1;
      const next = nextStepTime(t, end);
      if (next === undefined) {
        finish({ latencies, seconds: (now - firstAnswerAt) / 1000, skipped });
        return;
      }
      t = next;
      render();
    });

    post({ type: 'init', canvas, ...CANVAS }, [canvas]);
    post({ type: 'plan', plan });
    render();
  });
}

/** Plays the stored video after one discarded play, `repeats` times, each in a fresh worker. */
export async function playBenchVideo(location: string, repeats: number): Promise<PlayResult> {
  const plan = await planOf(location);
  await playOnce(plan);
  const runs: PlayRun[] = [];
  for (let repeat = 0; repeat < repeats; repeat += 1) runs.push(await playOnce(plan));
  const frames = runs[0]?.latencies.length ?? 0;
  const seconds = runs.reduce((sum, run) => sum + run.seconds, 0);
  return {
    ...summarizeLatencies(runs.map((run) => run.latencies)),
    frames,
    framesPerSecond: runs.reduce((sum, run) => sum + run.latencies.length, 0) / seconds,
    skipped: runs.reduce((sum, run) => sum + run.skipped, 0),
  };
}
