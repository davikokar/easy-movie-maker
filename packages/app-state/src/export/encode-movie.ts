import { createAudioMixer, createMixFeed } from '@moviemaker/audio';
import type { AudioMixer, MixFeed, MixFeedIssue, PreparedAudioSource } from '@moviemaker/audio';
import { frameTime } from '@moviemaker/core';
import type { AssetId, EditPlan, Fingerprint } from '@moviemaker/core';
import type { FrameProblem, FrameRenderer } from '@moviemaker/engine';
import type { MovieWriter, MovieWriterFailure } from '@moviemaker/media';

import type { ExportFailure } from './controller';
import type { ExportGap, ExportStartMessage, ExportWorkerMessage } from './export-protocol';

/** EL1: ten seconds of sound at 48 kHz, which is also the mix feed's default range. */
const STEP_SOUND_FRAMES = 480_000;
const STEP_MICROS = 10_000_000;
const CHANNELS = 2;

/** What `fill` and `mix` made of one range (EL2). */
export interface SoundRange {
  readonly aborted: boolean;
  readonly issues: readonly MixFeedIssue[];
  /** Source frames the mixer did not hold; 0 when all was there. */
  readonly missing: number;
  /** Interleaved stereo for the range; one buffer serves every call, so it is only good until the next. */
  readonly samples: Float32Array;
}

/** The sound of the export: one range at a time, a fill and then a mix of the same range. */
export interface EncodeSound {
  mix(start: number, frames: number, signal: AbortSignal): Promise<SoundRange>;
  /** Idempotent. */
  close(): void;
}

/** The messages the loop sends; the worker sends the blocks and the last message. */
export type EncodeMessage = Extract<
  ExportWorkerMessage,
  { type: 'sound' | 'frame' | 'gap' | 'finishing' }
>;

/** The three parts of the loop, so Node runs it with fakes (EL4), and where its messages go. */
export interface EncodeParts {
  readonly renderer: Pick<FrameRenderer, 'setPlan' | 'render'>;
  readonly writer: Pick<MovieWriter, 'addFrame' | 'addAudio' | 'finish' | 'cancel'>;
  /** Called once, and only for a movie with a sound track (EL11). */
  readonly makeSound: (plan: EditPlan) => EncodeSound;
  readonly send: (message: EncodeMessage) => void;
}

export type EncodeResult =
  | { readonly status: 'finished'; readonly bytes: number }
  | { readonly status: 'failed'; readonly failure: ExportFailure }
  | { readonly status: 'stopped' };

const STOPPED: EncodeResult = { status: 'stopped' };

function failed(failure: ExportFailure): EncodeResult {
  return { status: 'failed', failure };
}

/** What `createMixSound` makes its feed and mixer with. */
export interface MixLibraries {
  readonly createFeed: (source: PreparedAudioSource) => MixFeed;
  readonly createMixer: () => AudioMixer;
}

const REAL_MIX_LIBRARIES: MixLibraries = {
  createFeed: (source) => createMixFeed(source),
  createMixer: createAudioMixer,
};

/** One feed, one mixer, and one buffer for the whole export (EL2); `audio`'s, never our own mixing (XG2). */
export function createMixSound(
  plan: EditPlan,
  source: PreparedAudioSource,
  libraries: MixLibraries = REAL_MIX_LIBRARIES,
): EncodeSound {
  const feed = libraries.createFeed(source);
  const mixer = libraries.createMixer();
  const into = new Float32Array(STEP_SOUND_FRAMES * CHANNELS);
  return {
    async mix(start, frames, signal) {
      const filled = await feed.fill(plan, start, frames, { signal });
      if (filled.aborted) {
        return { aborted: true, issues: filled.issues, missing: 0, samples: into.subarray(0, 0) };
      }
      const missing = mixer.mix(plan, start, frames, into, feed);
      return {
        aborted: false,
        issues: filled.issues,
        missing,
        samples: into.subarray(0, frames * CHANNELS),
      };
    },
    close() {
      feed.close();
    },
  };
}

// Settles undefined when the signal fires first (and calls `cutShort`), else with the answer. The
// call left open is never awaited again, and a late rejection of it is not unhandled.
function untilStopped<T>(
  signal: AbortSignal,
  call: Promise<T>,
  cutShort?: () => void,
): Promise<{ readonly value: T } | undefined> {
  return new Promise((resolve, reject) => {
    const onAbort = (): void => {
      cutShort?.();
      resolve(undefined);
    };
    signal.addEventListener('abort', onAbort, { once: true });
    call.then(
      (value) => {
        signal.removeEventListener('abort', onAbort);
        resolve({ value });
      },
      (error: unknown) => {
        signal.removeEventListener('abort', onAbort);
        reject(error);
      },
    );
    if (signal.aborted) onAbort();
  });
}

/** EL1 to EL11: the sound and the pictures, ten seconds at a time, into the movie writer. */
export async function encodeMovie(
  parts: EncodeParts,
  start: ExportStartMessage,
  signal: AbortSignal,
): Promise<EncodeResult> {
  if (signal.aborted) return STOPPED;

  const { plan, frameCount, soundFrames } = start;
  const rate = start.movie.video.frameRate;
  const acceptedAssets = new Set<string>(start.accepted.assetIds);
  const acceptedSounds = new Set<Fingerprint>(start.accepted.fingerprints);
  const told = new Set<string>();
  const cancelWriter = (): void => {
    void parts.writer.cancel();
  };

  function tellOnce(key: string, gap: ExportGap): void {
    if (told.has(key)) return;
    told.add(key);
    parts.send({ type: 'gap', gap });
  }

  // A writer's failure after the signal, a cancel, or a refused write is not told (EL10, WP5):
  // the page names it, or asked for it.
  function writerEnding(failure: MovieWriterFailure): EncodeResult {
    if (signal.aborted || failure.code === 'cancelled' || failure.code === 'write-failed') {
      return STOPPED;
    }
    return failed({ code: failure.code, message: failure.message });
  }

  // EL5.
  function soundEnding(range: SoundRange): EncodeResult | undefined {
    const unaccepted = range.issues.some((issue) => !acceptedSounds.has(issue.fingerprint));
    if (!unaccepted && range.missing === 0) return undefined;
    if (!unaccepted) {
      // Only accepted sounds have issues: they are not why the export fails.
      const accepted = range.issues.map((issue) => `${issue.fingerprint} (${issue.code})`);
      return failed({
        code: 'sound-missing',
        message:
          `the mix lacked ${range.missing} source frames of sound` +
          (accepted.length > 0 ? ` (accepted sounds with issues: ${accepted.join(', ')})` : ''),
      });
    }
    const fingerprints = [...new Set(range.issues.map((issue) => issue.fingerprint))];
    const describe = (issue: MixFeedIssue): string => `${issue.fingerprint} (${issue.code})`;
    const notAccepted = range.issues.filter((issue) => !acceptedSounds.has(issue.fingerprint));
    const accepted = range.issues.filter((issue) => acceptedSounds.has(issue.fingerprint));
    const parts = [
      `the mix lacked sound that was not accepted: ${notAccepted.map(describe).join(', ')}`,
    ];
    if (range.missing > 0) parts.push(`${range.missing} source frames of sound were missing`);
    if (accepted.length > 0) {
      parts.push(`accepted sounds with issues: ${accepted.map(describe).join(', ')}`);
    }
    return failed({ code: 'sound-missing', message: parts.join('; '), fingerprints });
  }

  // EL6: an accepted picture becomes a gap; anything else ends the export.
  function pictureEnding(problems: readonly FrameProblem[]): EncodeResult | undefined {
    for (const problem of problems) {
      if (problem.code === 'source-unavailable') {
        if (!acceptedAssets.has(problem.assetId)) {
          return failed({
            code: 'picture-missing',
            message: `the picture of asset ${problem.assetId} could not be drawn (${problem.reason})`,
            assetId: problem.assetId as AssetId,
          });
        }
        tellOnce(`picture:${problem.assetId}:${problem.reason}`, {
          kind: 'picture',
          assetId: problem.assetId as AssetId,
          reason: problem.reason,
        });
      } else {
        return failed({
          code: 'preset-failed',
          message: `preset ${problem.presetId} could not be drawn (${problem.code})`,
          presetId: problem.presetId,
        });
      }
    }
    return undefined;
  }

  async function soundStep(
    sound: EncodeSound,
    from: number,
    frames: number,
  ): Promise<EncodeResult | undefined> {
    const mixed = await untilStopped(signal, sound.mix(from, frames, signal));
    if (mixed === undefined || mixed.value.aborted) return STOPPED;
    const range = mixed.value;

    const ending = soundEnding(range);
    if (ending !== undefined) return ending;
    for (const issue of range.issues) {
      tellOnce(`sound:${issue.fingerprint}`, {
        kind: 'sound',
        fingerprint: issue.fingerprint,
        code: issue.code,
        message: issue.message,
      });
    }

    const added = await untilStopped(
      signal,
      parts.writer.addAudio(from, range.samples),
      cancelWriter,
    );
    if (added === undefined) return STOPPED;
    if (!added.value.ok) return writerEnding(added.value.failure);
    parts.send({ type: 'sound', done: from + frames });
    return undefined;
  }

  async function frameStep(
    index: number,
    time: number,
    duration: number,
  ): Promise<EncodeResult | undefined> {
    // A render is not cut short: it ends by itself, or the watchdog ends the worker (EL10).
    const rendered = await parts.renderer.render(time, duration);
    if (signal.aborted) {
      if (rendered.status === 'drawn') rendered.frame.close();
      return STOPPED;
    }
    if (rendered.status === 'context-lost') {
      return failed({ code: 'context-lost', message: 'the graphics context was lost' });
    }
    if (rendered.status === 'failed') {
      return failed({ code: 'render-failed', message: rendered.detail });
    }

    const frame = rendered.frame;
    try {
      const ending = pictureEnding(rendered.problems);
      if (ending !== undefined) {
        frame.close();
        return ending;
      }
    } catch (error) {
      frame.close();
      throw error;
    }

    // The writer closes the frame on every path from here on (EL8).
    const added = await untilStopped(signal, parts.writer.addFrame(frame), cancelWriter);
    if (added === undefined) return STOPPED;
    if (!added.value.ok) return writerEnding(added.value.failure);
    parts.send({ type: 'frame', done: index + 1 });
    return undefined;
  }

  // The frames due in the step that ends before `limit` (EL1, EL3, SZ4).
  let nextFrame = 0;
  let nextTime = frameTime(0, rate);
  async function framesBefore(limit: number): Promise<EncodeResult | undefined> {
    while (nextFrame < frameCount && nextTime < limit) {
      if (signal.aborted) return STOPPED;
      const index = nextFrame;
      const time = nextTime;
      nextTime = frameTime(index + 1, rate);
      nextFrame = index + 1;
      const ending = await frameStep(index, time, nextTime - time);
      if (ending !== undefined) return ending;
    }
    return undefined;
  }

  parts.renderer.setPlan(plan);
  const sound = soundFrames > 0 ? parts.makeSound(plan) : undefined;
  try {
    if (sound === undefined) {
      const ending = await framesBefore(Infinity);
      if (ending !== undefined) return ending;
    } else {
      for (let done = 0; done < soundFrames;) {
        if (signal.aborted) return STOPPED;
        const frames = Math.min(STEP_SOUND_FRAMES, soundFrames - done);
        const ending = await soundStep(sound, done, frames);
        if (ending !== undefined) return ending;
        done += frames;
        // The last step takes every frame that is left.
        const limit = done >= soundFrames ? Infinity : (done / STEP_SOUND_FRAMES) * STEP_MICROS;
        const framesEnding = await framesBefore(limit);
        if (framesEnding !== undefined) return framesEnding;
      }
    }

    // EL9.
    if (signal.aborted) return STOPPED;
    parts.send({ type: 'finishing' });
    const finished = await untilStopped(signal, parts.writer.finish(), cancelWriter);
    if (finished === undefined) return STOPPED;
    if (!finished.value.ok) return writerEnding(finished.value.failure);
    return { status: 'finished', bytes: finished.value.value.bytes };
  } finally {
    sound?.close();
  }
}
