import type { Micros } from '../timing/index';
import { MINIMUM_CLIP_MARGIN } from '../timing/index';
import type { Project, VisualClip } from '../model/index';
import { without } from './guards';
import type { Notice } from './types';

/** `floor(a × room / (a + b))` and `floor(b × room / (a + b))`, exact beyond 2^53; flooring keeps the sum within `room` (C6). Needs `a + b > 0`. */
export function shrinkProportionally(
  a: Micros,
  b: Micros,
  room: Micros,
): readonly [Micros, Micros] {
  const sum = BigInt(a) + BigInt(b);
  const scaledRoom = BigInt(room);
  return [Number((BigInt(a) * scaledRoom) / sum), Number((BigInt(b) * scaledRoom) / sum)];
}

/** The clip itself when both fades fit its `length`, else a copy with both scaled down by C6's rule. */
export function fitFades<T extends { readonly fadeIn: Micros; readonly fadeOut: Micros }>(
  clip: T,
  length: Micros,
): T {
  if (clip.fadeIn + clip.fadeOut <= length) return clip;
  const [fadeIn, fadeOut] = shrinkProportionally(clip.fadeIn, clip.fadeOut, length);
  return { ...clip, fadeIn, fadeOut };
}

function withTransitionDuration(clip: VisualClip, duration: Micros): VisualClip {
  if (duration === 0) return without(clip, 'transitionIn') as VisualClip;
  if (clip.transitionIn === undefined) return clip;
  return { ...clip, transitionIn: { ...clip.transitionIn, duration } };
}

/**
 * C6: for every clip in sequence order, shortens its two transitions proportionally, flooring, until it keeps
 * `MINIMUM_CLIP_MARGIN` of its own. One notice per changed transition, from its original duration to its final one.
 * `durations` holds the effective duration of each clip of `project.sequence`.
 */
export function restoreMinimumDurations(
  project: Project,
  durations: readonly Micros[],
): { readonly project: Project; readonly notices: readonly Notice[] } {
  const original = project.sequence.map((clip) => clip.transitionIn?.duration ?? 0);
  const current = [...original];

  project.sequence.forEach((_clip, index) => {
    const incoming = current[index] ?? 0;
    const following = current[index + 1] ?? 0;
    const duration = durations[index] ?? 0;
    // A clip shorter than the margin without transitions has nothing to shorten.
    if (incoming + following === 0 || incoming + following + MINIMUM_CLIP_MARGIN <= duration)
      return;

    const room = Math.max(0, duration - MINIMUM_CLIP_MARGIN);
    const [shortenedIncoming, shortenedFollowing] = shrinkProportionally(incoming, following, room);
    current[index] = shortenedIncoming;
    if (index + 1 < current.length) current[index + 1] = shortenedFollowing;
  });

  const notices: Notice[] = [];
  const sequence = project.sequence.map((clip, index) => {
    const from = original[index] ?? 0;
    const to = current[index] ?? 0;
    if (from === to) return clip;
    notices.push(
      to === 0
        ? { code: 'transition-removed', severity: 'warning', clipId: clip.id, from }
        : { code: 'transition-shortened', severity: 'info', clipId: clip.id, from, to },
    );
    return withTransitionDuration(clip, to);
  });

  if (notices.length === 0) return { project, notices };
  return { project: { ...project, sequence }, notices };
}
