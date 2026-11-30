import type { Micros } from '../timing/index';
import type { BuiltClip } from './layers';
import type { Placed } from './placement';
import type { CaptionLayer, TransitionLayer, VisualSegment } from './types';

/**
 * V1, V3: for each clip, a transition segment `[s, s + a)` when it has an incoming transition `a`, then a body
 * segment up to the start of the next clip's transition. Segments never overlap and cover `[0, movieDuration)`.
 * `captions` are listed in every segment they meet, by start.
 */
export function visualSegments(
  placed: Placed,
  clips: readonly BuiltClip[],
  captions: readonly CaptionLayer[],
): readonly VisualSegment[] {
  const captionsByStart = [...captions].sort((a, b) => a.start - b.start);
  const transitionDuration = (index: number): Micros =>
    placed.project.sequence[index]?.transitionIn?.duration ?? 0;

  const segments: VisualSegment[] = [];
  clips.forEach((built, index) => {
    const start = placed.clipStarts[index] ?? 0;
    const end = start + (placed.durations[index] ?? 0);
    const incoming = transitionDuration(index);
    const following = transitionDuration(index + 1);

    const add = (from: Micros, to: Micros, transition?: TransitionLayer): void => {
      segments.push({
        start: from,
        end: to,
        layer: built.layer,
        ...(transition === undefined ? {} : { transition }),
        captions: captionsByStart.filter((caption) => caption.start < to && caption.end > from),
      });
    };

    if (incoming > 0) {
      // V5: a transition whose preset is unknown leaves a cut at the clip's start, with the timing unchanged.
      const outgoing = clips[index - 1]?.layer;
      add(
        start,
        start + incoming,
        built.transition === undefined
          ? undefined
          : {
              preset: built.transition,
              start,
              end: start + incoming,
              outgoing: outgoing ?? { kind: 'background' },
            },
      );
    }
    add(start + incoming, end - following);
  });
  return segments;
}
