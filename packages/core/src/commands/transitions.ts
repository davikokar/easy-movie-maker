import type { ClipId, PresetRef, Project, VisualClip } from '../model/index';
import { MINIMUM_CLIP_MARGIN } from '../timing/index';
import type { Micros } from '../timing/index';
import {
  applied,
  assertCurrentVersion,
  findVisualClip,
  invalidArgument,
  rejected,
  replaceClip,
  requireMicros,
  requirePresetId,
  sequenceDurations,
  without,
} from './guards';
import { settledResult } from './settle';
import type { CommandResult, TransitionArgument } from './types';

/** Phase 6 Q6.7, specification §5.1. */
export const DEFAULT_TRANSITION_DURATION: Micros = 1_000_000;

/** K7: the longest transition the clip's own and its preceding clip's minimum durations allow; 0 when there is no room. */
export function maxTransitionDuration(project: Project, clipId: ClipId): Micros {
  const { index } = findVisualClip(project, clipId);
  const durations = sequenceDurations(project);

  const following = project.sequence[index + 1]?.transitionIn?.duration ?? 0;
  let maximum = (durations[index] ?? 0) - MINIMUM_CLIP_MARGIN - following;
  if (index > 0) {
    const preceding = project.sequence[index - 1]?.transitionIn?.duration ?? 0;
    maximum = Math.min(maximum, (durations[index - 1] ?? 0) - MINIMUM_CLIP_MARGIN - preceding);
  }
  return Math.max(0, maximum);
}

function checkedParams(params: PresetRef['params']): PresetRef['params'] {
  if (params === undefined) return undefined;
  for (const [name, value] of Object.entries(params)) {
    const valid =
      typeof value === 'string' ||
      typeof value === 'boolean' ||
      (typeof value === 'number' && Number.isFinite(value));
    if (name === '__proto__' || !valid)
      invalidArgument(`transition parameter "${name}" cannot be stored`);
  }
  return { ...params };
}

function sameParams(a: PresetRef['params'], b: PresetRef['params']): boolean {
  if (a === undefined || b === undefined) return a === b;
  const names = Object.keys(a);
  return names.length === Object.keys(b).length && names.every((name) => a[name] === b[name]);
}

/** K7: sets or removes a clip's incoming transition. */
export function setTransition(
  project: Project,
  args: { readonly clipId: ClipId; readonly transition: TransitionArgument | undefined },
): CommandResult {
  assertCurrentVersion(project);
  const { clip, index } = findVisualClip(project, args.clipId);
  const requested = args.transition;

  if (requested === undefined) {
    if (clip.transitionIn === undefined) return applied(project);
    return settledResult(
      project,
      replaceClip(project, index, without(clip, 'transitionIn') as VisualClip),
    );
  }

  requirePresetId(requested.id, 'transition.id');
  const params = checkedParams(requested.params);
  const maximum = maxTransitionDuration(project, clip.id);

  let duration: Micros;
  if (requested.duration === undefined) {
    // Without a duration: keep the clip's current length, else the default, limited to what fits.
    duration = Math.min(clip.transitionIn?.duration ?? DEFAULT_TRANSITION_DURATION, maximum);
  } else {
    duration = requireMicros(requested.duration, 'transition.duration');
    if (duration < 1)
      invalidArgument('transition.duration must be at least 1 µs; remove the transition instead');
  }
  if (duration < 1 || duration > maximum) return rejected({ code: 'transition-too-long', maximum });

  const current = clip.transitionIn;
  if (
    current !== undefined &&
    current.id === requested.id &&
    current.duration === duration &&
    sameParams(current.params, params)
  ) {
    return applied(project);
  }

  const transitionIn = {
    id: requested.id,
    ...(params === undefined ? {} : { params }),
    duration,
  };
  return settledResult(project, replaceClip(project, index, { ...clip, transitionIn }));
}
