import { TimingError } from './errors';
import { assertNonNegativeSafeInteger, assertWithinSafeRange, type Micros } from './micros';

/** What the timing of the sequence needs from a visual clip. */
export interface ClipTiming {
  readonly effectiveDuration: Micros;
  /** Duration of the incoming transition, 0 without one. */
  readonly transitionInDuration: Micros;
}

export interface SequenceTiming {
  readonly clipStarts: readonly Micros[];
  readonly movieDuration: Micros;
}

/** Provisional (specification §5.1, §9). */
export const MINIMUM_CLIP_MARGIN: Micros = 100_000;

export interface MinimumDurationViolation {
  readonly index: number;
  readonly effectiveDuration: Micros;
  readonly minimum: Micros;
}

function assertClips(clips: readonly ClipTiming[]): void {
  clips.forEach((clip, index) => {
    assertNonNegativeSafeInteger(clip.effectiveDuration, `clips[${index}].effectiveDuration`);
    assertNonNegativeSafeInteger(clip.transitionInDuration, `clips[${index}].transitionInDuration`);
  });
}

/** Derived clip starts and movie duration (R4). The first clip's transition does not shift anything. */
export function sequenceTiming(clips: readonly ClipTiming[]): SequenceTiming {
  assertClips(clips);

  const clipStarts: Micros[] = [];
  let previousEnd = 0;
  clips.forEach((clip, index) => {
    const previous = clips[index - 1];
    if (clip.transitionInDuration > clip.effectiveDuration) {
      throw new TimingError(
        'transition-exceeds-clip',
        `clips[${index}] is shorter than its own transition`,
      );
    }
    if (previous !== undefined && clip.transitionInDuration > previous.effectiveDuration) {
      throw new TimingError(
        'transition-exceeds-clip',
        `clips[${index}] has a transition longer than the preceding clip`,
      );
    }

    const start = previous === undefined ? 0 : previousEnd - clip.transitionInDuration;
    previousEnd = start + clip.effectiveDuration;
    assertWithinSafeRange(previousEnd, `end of clips[${index}]`);
    clipStarts.push(start);
  });

  return { clipStarts, movieDuration: previousEnd };
}

/** Shortest effective duration a clip may have between its own and the next transition (R5). */
export function minimumClipDuration(
  transitionInDuration: Micros,
  nextTransitionInDuration: Micros,
): Micros {
  assertNonNegativeSafeInteger(transitionInDuration, 'transitionInDuration');
  assertNonNegativeSafeInteger(nextTransitionInDuration, 'nextTransitionInDuration');

  const minimum = transitionInDuration + nextTransitionInDuration + MINIMUM_CLIP_MARGIN;

  assertWithinSafeRange(minimum, 'minimum clip duration');
  return minimum;
}

/** Every clip shorter than its minimum, in index order; a violation is data, never thrown (R5). */
export function minimumDurationViolations(
  clips: readonly ClipTiming[],
): readonly MinimumDurationViolation[] {
  assertClips(clips);

  const violations: MinimumDurationViolation[] = [];
  clips.forEach((clip, index) => {
    const next = clips[index + 1];
    const minimum = minimumClipDuration(clip.transitionInDuration, next?.transitionInDuration ?? 0);
    if (clip.effectiveDuration < minimum) {
      // `+ 0` turns an input -0 into 0.
      violations.push({ index, effectiveDuration: clip.effectiveDuration + 0, minimum });
    }
  });
  return violations;
}
