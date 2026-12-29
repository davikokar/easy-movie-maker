import type { PreparedAudio, PreparedAudioResult, PreparedAudioSource } from '@moviemaker/audio';
import type {
  Asset,
  AssetId,
  ClipLayer,
  CompileMode,
  EditPlan,
  Fingerprint,
  ResolvedMedia,
} from '@moviemaker/core';

import type { MediaJob, MediaJobAnswer, MediaJobs } from '../session/media-jobs';
import type { ExportProblem } from './controller';

type UnreadableAsset = Extract<ExportProblem, { code: 'unreadable-asset' }>;

function reasonOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** The plan's own problems that the export lists, then the unreadable assets (CH6). */
export function listProblems(
  plan: EditPlan,
  unreadable: readonly ExportProblem[],
): readonly ExportProblem[] {
  const own: ExportProblem[] = [];
  for (const diagnostic of plan.diagnostics) {
    if (
      diagnostic.code === 'missing-asset' ||
      diagnostic.code === 'unknown-preset' ||
      diagnostic.code === 'beyond-source'
    ) {
      own.push(diagnostic);
    }
  }
  return [...own, ...unreadable];
}

// Pictures by time, a transition's outgoing clip before its incoming one, then sound: the order the plan first uses them.
function usedAssetIds(plan: EditPlan): readonly AssetId[] {
  const ids = new Set<AssetId>();
  const addLayer = (layer: ClipLayer | { readonly kind: 'background' }): void => {
    if (layer.kind === 'photo' || layer.kind === 'video') ids.add(layer.assetId);
  };
  for (const segment of plan.visual) {
    if (segment.transition !== undefined) addLayer(segment.transition.outgoing);
    addLayer(segment.layer);
  }
  for (const segment of plan.audio) ids.add(segment.assetId);
  return [...ids];
}

export type AssetResolver = (asset: Asset, mode: CompileMode) => ResolvedMedia | undefined;

export interface AssetCheckOptions {
  readonly jobs: Pick<MediaJobs, 'probe' | 'location'>;
  readonly plan: EditPlan;
  readonly assets: Readonly<Record<AssetId, Asset>>;
  readonly resolveAsset: AssetResolver;
}

export type AssetCheckOutcome =
  | { readonly status: 'checked'; readonly unreadable: readonly UnreadableAsset[] }
  | { readonly status: 'cancelled' };

export interface AssetCheck {
  /** Settles once and never rejects. */
  readonly outcome: Promise<AssetCheckOutcome>;
  /** Settles `outcome` as `cancelled` now and cancels the open probes; their late answers change nothing. */
  cancel(): void;
}

function unreadable(
  asset: Asset,
  reason: UnreadableAsset['reason'],
  message: string,
): UnreadableAsset {
  return {
    code: 'unreadable-asset',
    severity: 'warning',
    assetId: asset.id,
    fingerprint: asset.fingerprint,
    reason,
    message: `${asset.fileName}: ${message}`,
  };
}

function judgeProbe(
  asset: Asset,
  location: string,
  answer: MediaJobAnswer<'probe'>,
): UnreadableAsset | undefined {
  if (answer.status === 'done') {
    if (!answer.output.ok) {
      const { failure } = answer.output;
      return unreadable(asset, 'failed', `the probe failed (${failure.code}): ${failure.message}`);
    }
    if (answer.output.value.fingerprint === asset.fingerprint) return undefined;
    return unreadable(asset, 'changed', `${location} is not the file the project knew`);
  }
  if (answer.status === 'failed') {
    return unreadable(asset, 'failed', `the probe failed (${answer.code}): ${answer.message}`);
  }
  if (answer.status === 'refused') {
    return unreadable(asset, 'failed', `the probe was refused (${answer.reason})`);
  }
  return unreadable(asset, 'failed', 'the probe was cancelled');
}

/** CH4 and CH5: probes each asset the plan shows or plays, together, unless the session has probed it at that location. */
export function startAssetCheck(options: AssetCheckOptions): AssetCheck {
  const { jobs, plan, assets, resolveAsset } = options;

  // Every location is worked out before any probe is asked, so a resolver that throws leaves no job open.
  const targets: Array<{ readonly asset: Asset; readonly location: string }> = [];
  for (const id of usedAssetIds(plan)) {
    const asset = assets[id];
    if (asset === undefined) continue;
    const location = resolveAsset(asset, 'export')?.source;
    if (location === undefined || jobs.location(asset.fingerprint) === location) continue;
    targets.push({ asset, location });
  }

  let ended = false;
  let settle!: (outcome: AssetCheckOutcome) => void;
  const outcome = new Promise<AssetCheckOutcome>((resolve) => {
    settle = resolve;
  });
  const open: Array<MediaJob<'probe'>> = [];

  const answers = targets.map(({ asset, location }): Promise<UnreadableAsset | undefined> => {
    let job: MediaJob<'probe'>;
    try {
      job = jobs.probe(location, { priority: 'user' });
    } catch (error) {
      return Promise.resolve(unreadable(asset, 'failed', `the probe threw: ${reasonOf(error)}`));
    }
    open.push(job);
    return job.outcome.then(
      (answer) => judgeProbe(asset, location, answer),
      (error: unknown) => unreadable(asset, 'failed', `the probe rejected: ${reasonOf(error)}`),
    );
  });

  void Promise.all(answers).then((found) => {
    if (ended) return;
    ended = true;
    settle({
      status: 'checked',
      unreadable: found.filter((entry): entry is UnreadableAsset => entry !== undefined),
    });
  });

  return {
    outcome,
    cancel() {
      if (ended) return;
      ended = true;
      settle({ status: 'cancelled' });
      // A cancel that throws does not spare the others; the first error is raised after all are asked.
      const errors: unknown[] = [];
      for (const job of open) {
        try {
          job.cancel();
        } catch (error) {
          errors.push(error);
        }
      }
      if (errors.length > 0) throw errors[0];
    },
  };
}

/** PS1: each sound the mixer will play, once, in the plan's order; not an accepted unreadable one, not one heard only at another speed. */
export function soundsToPrepare(
  plan: EditPlan,
  unreadable: ReadonlySet<Fingerprint>,
): readonly Fingerprint[] {
  const fingerprints = new Set<Fingerprint>();
  for (const segment of plan.audio) {
    if (segment.mapping.speed === 1 && !unreadable.has(segment.fingerprint)) {
      fingerprints.add(segment.fingerprint);
    }
  }
  return [...fingerprints];
}

export interface SoundProgress {
  /** Sounds dealt with. */
  readonly done: number;
  readonly total: number;
  /** The current sound's own, 0 to 1. */
  readonly fraction: number;
}

export interface FailedSound {
  readonly fingerprint: Fingerprint;
  readonly message: string;
}

export type SoundPreparationOutcome =
  | {
      readonly status: 'ready';
      /** Answered `none`: the mixer will report them, and nobody is told (PS3). */
      readonly silent: readonly Fingerprint[];
      /** Failed with consent (PS5). */
      readonly failed: readonly FailedSound[];
    }
  | {
      readonly status: 'failed';
      /** Every sound known to have failed. */
      readonly fingerprints: readonly Fingerprint[];
      readonly message: string;
    }
  | { readonly status: 'cancelled' };

export interface SoundPreparationOptions {
  readonly jobs: Pick<MediaJobs, 'prepareAudio'>;
  readonly soundSource: PreparedAudioSource;
  readonly plan: EditPlan;
  /** The accepted unreadable assets' fingerprints (CH8). */
  readonly unreadable: ReadonlySet<Fingerprint>;
  readonly acceptProblems: boolean;
  /** After each job's progress and each sound dealt with; never after `cancel` or `close`. */
  readonly onProgress: (progress: SoundProgress) => void;
  /** What a sound's `close` threw; the clean-up goes on. */
  readonly raise: (error: unknown) => void;
}

export interface SoundPreparation {
  /** The sounds to prepare; 0 means no `preparing`. */
  readonly total: number;
  /** Settles once and never rejects. */
  readonly outcome: Promise<SoundPreparationOutcome>;
  /** Settles `outcome` as `cancelled` now; cancels the open job and gives up an opening. Keeps the open sounds. */
  cancel(): void;
  /** Cancels, then closes every sound opened; one that opens later is closed on arrival. Idempotent. */
  close(): void;
}

type Step =
  | { readonly kind: 'prepared' | 'silent' }
  | { readonly kind: 'failed'; readonly message: string; readonly hard: boolean };

/** PS1 to PS7: prepares the sounds one at a time, and keeps each open until `close`. */
export function startSoundPreparation(options: SoundPreparationOptions): SoundPreparation {
  const { jobs, soundSource, acceptProblems, onProgress, raise } = options;
  const fingerprints = soundsToPrepare(options.plan, options.unreadable);
  const total = fingerprints.length;

  let ended = false;
  let current = -1;
  let job: MediaJob<'prepared-audio'> | undefined;
  let opening: AbortController | undefined;
  const opened: PreparedAudio[] = [];
  const silent: Fingerprint[] = [];
  const failed: FailedSound[] = [];
  let settle!: (outcome: SoundPreparationOutcome) => void;
  const outcome = new Promise<SoundPreparationOutcome>((resolve) => {
    settle = resolve;
  });

  function finish(result: SoundPreparationOutcome): void {
    if (ended) return;
    ended = true;
    settle(result);
  }

  function release(sound: PreparedAudio): void {
    try {
      sound.close();
    } catch (error) {
      raise(error);
    }
  }

  function ask(
    fingerprint: Fingerprint,
    at: number,
  ): Promise<MediaJobAnswer<'prepared-audio'> | Error> {
    return new Promise((resolve) => {
      let started: MediaJob<'prepared-audio'>;
      try {
        started = jobs.prepareAudio(fingerprint, {
          priority: 'user',
          onProgress: (fraction) => {
            if (!ended && current === at) onProgress({ done: at, total, fraction });
          },
        });
      } catch (error) {
        resolve(new Error(reasonOf(error)));
        return;
      }
      job = started;
      started.outcome.then(resolve, (error: unknown) => {
        resolve(new Error(reasonOf(error)));
      });
    });
  }

  async function open(fingerprint: Fingerprint): Promise<Step | undefined> {
    const controller = new AbortController();
    opening = controller;
    let result: PreparedAudioResult<PreparedAudio>;
    try {
      result = await soundSource.open(fingerprint, { signal: controller.signal });
    } catch (error) {
      result = { ok: false, failure: { code: 'io-error', message: reasonOf(error) } };
    }
    opening = undefined;
    if (result.ok) {
      if (ended) {
        release(result.value);
        return undefined;
      }
      opened.push(result.value);
      return { kind: 'prepared' };
    }
    if (ended) return undefined;
    const { code, message } = result.failure;
    return {
      kind: 'failed',
      message: `opening the sound failed (${code}): ${message}`,
      hard: false,
    };
  }

  async function prepareOne(fingerprint: Fingerprint, at: number): Promise<Step | undefined> {
    const answer = await ask(fingerprint, at);
    job = undefined;
    if (ended) return undefined;
    if (answer instanceof Error) {
      return { kind: 'failed', message: `the job threw: ${answer.message}`, hard: false };
    }
    if (answer.status === 'refused') {
      return {
        kind: 'failed',
        message: `the job was refused (${answer.reason})`,
        hard: answer.reason === 'closed',
      };
    }
    if (answer.status === 'failed') {
      return {
        kind: 'failed',
        message: `the job failed (${answer.code}): ${answer.message}`,
        hard: false,
      };
    }
    if (answer.status === 'cancelled') {
      return { kind: 'failed', message: 'the job was cancelled by someone else', hard: false };
    }
    if (answer.output.audio === 'none') return { kind: 'silent' };
    return open(fingerprint);
  }

  async function run(): Promise<void> {
    for (const [at, fingerprint] of fingerprints.entries()) {
      if (ended) return;
      current = at;
      const step = await prepareOne(fingerprint, at);
      if (step === undefined) return;
      if (step.kind === 'failed') {
        if (!acceptProblems || step.hard) {
          finish({
            status: 'failed',
            fingerprints: [...failed.map((sound) => sound.fingerprint), fingerprint],
            message: `${fingerprint}: ${step.message}`,
          });
          return;
        }
        failed.push({ fingerprint, message: `${fingerprint}: ${step.message}` });
      } else if (step.kind === 'silent') {
        silent.push(fingerprint);
      }
      onProgress({ done: at + 1, total, fraction: 0 });
    }
    finish({ status: 'ready', silent, failed });
  }

  function cancel(): void {
    finish({ status: 'cancelled' });
    try {
      job?.cancel();
    } finally {
      opening?.abort();
    }
  }

  void run();

  return {
    total,
    outcome,
    cancel,
    close() {
      try {
        cancel();
      } finally {
        for (const sound of opened.splice(0)) release(sound);
      }
    },
  };
}
