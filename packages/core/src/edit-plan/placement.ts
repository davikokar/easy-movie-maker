import { settleAnchors } from '../commands/anchors';
import { sequenceDurations } from '../commands/guards';
import { restoreMinimumDurations } from '../commands/minimum-duration';
import type { Notice } from '../commands/index';
import type { Project } from '../model/index';
import { sequenceTiming } from '../timing/index';
import type { Micros } from '../timing/index';
import type { Diagnostic } from './types';

/** E4: the revision with its transitions clamped and its anchored items settled, and every time derived from it. */
export interface Placed {
  readonly ok: true;
  /** The revision itself when it obeys the minimum clip duration. */
  readonly project: Project;
  /** Effective duration of each clip of `project.sequence`. */
  readonly durations: readonly Micros[];
  readonly clipStarts: readonly Micros[];
  readonly movieDuration: Micros;
  /** Timeline start of each caption of `project.captions`. */
  readonly captionStarts: readonly Micros[];
  /** Timeline start of each narration clip of `project.narration.clips`. */
  readonly narrationStarts: readonly Micros[];
  /** What the next command would have adjusted; empty for a revision a command returned. */
  readonly notices: readonly Notice[];
}

/** D5: clamping lengthens the movie beyond `Number.MAX_SAFE_INTEGER`. */
export interface TooLong {
  readonly ok: false;
  readonly diagnostics: readonly Diagnostic[];
}

/** E5: the end of an item of `length` that starts before `movieDuration`, cut at the end of the movie; no end beyond the safe range is formed. */
export function cutEnd(start: Micros, length: Micros, movieDuration: Micros): Micros {
  return length > movieDuration - start ? movieDuration : start + length;
}

export function placeMovie(revision: Project): Placed | TooLong {
  const durations = sequenceDurations(revision);
  const minimum = restoreMinimumDurations(revision, durations);
  let project = minimum.project;
  let notices = minimum.notices;

  // Later clips now start later, so an anchored item may land on another (C7).
  if (notices.length > 0) {
    const settled = settleAnchors(revision, project);
    if (settled === undefined) {
      return {
        ok: false,
        diagnostics: [
          ...notices,
          { code: 'movie-too-long', severity: 'warning', maximum: Number.MAX_SAFE_INTEGER },
        ],
      };
    }
    project = settled.project;
    notices = [...notices, ...settled.notices];
  }

  const { clipStarts, movieDuration } = sequenceTiming(
    project.sequence.map((clip, index) => ({
      effectiveDuration: durations[index] ?? 0,
      transitionInDuration: clip.transitionIn?.duration ?? 0,
    })),
  );
  const startOfAnchor = new Map<string, Micros>(
    project.sequence.map((clip, index) => [clip.id, clipStarts[index] ?? 0]),
  );
  // An item's anchor is a clip of the sequence (I-rules); its start plus its offset lies inside that clip.
  const startOf = (item: { readonly anchorClipId: string; readonly offset: Micros }): Micros =>
    (startOfAnchor.get(item.anchorClipId) ?? 0) + item.offset;

  return {
    ok: true,
    project,
    durations,
    clipStarts,
    movieDuration,
    captionStarts: project.captions.map(startOf),
    narrationStarts: project.narration.clips.map(startOf),
    notices,
  };
}
