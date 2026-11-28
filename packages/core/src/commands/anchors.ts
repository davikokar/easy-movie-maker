import type { Caption, ClipId, NarrationClip, Project } from '../model/index';
import { TimingError, sequenceTiming } from '../timing/index';
import type { Micros } from '../timing/index';
import { invalidArgument, sequenceDurations } from './guards';
import { fitFades } from './minimum-duration';
import type { Notice } from './types';

interface Settled {
  readonly project: Project;
  readonly notices: readonly Notice[];
}

interface Placement {
  readonly clipIds: readonly ClipId[];
  readonly indexOf: ReadonlyMap<string, number>;
  readonly durations: readonly Micros[];
  readonly starts: readonly Micros[];
}

/** Effective durations and clip starts of a project whose transitions fit (after C6); undefined when an end lies beyond Number.MAX_SAFE_INTEGER. */
function placementOf(project: Project): Placement | undefined {
  const durations = sequenceDurations(project);
  const timings = project.sequence.map((clip, index) => ({
    effectiveDuration: durations[index] ?? 0,
    transitionInDuration: clip.transitionIn?.duration ?? 0,
  }));
  try {
    const { clipStarts } = sequenceTiming(timings);
    return {
      clipIds: project.sequence.map((clip) => clip.id),
      indexOf: new Map(project.sequence.map((clip, index) => [clip.id, index])),
      durations,
      starts: clipStarts,
    };
  } catch (error) {
    if (!(error instanceof TimingError)) throw error;
    if (error.code === 'unsafe-integer') return undefined;
    return invalidArgument(`the sequence has no defined timing: ${error.message}`);
  }
}

interface Anchored {
  readonly anchorClipId: ClipId;
  readonly offset: Micros;
}

/** What differs between captions and narration clips in A3 and A4. */
interface ItemKind<T extends Anchored> {
  readonly length: (item: T) => Micros;
  readonly withLength: (item: T, length: Micros) => T;
  readonly reanchored: (item: T, moved: boolean) => Notice;
  readonly shortened: (from: T, to: T) => readonly Notice[];
  readonly removed: (item: T) => Notice;
}

const captionKind: ItemKind<Caption> = {
  length: (caption) => caption.duration,
  withLength: (caption, duration) => ({ ...caption, duration }),
  reanchored: (caption, moved) => ({
    code: 'caption-reanchored',
    severity: 'info',
    captionId: caption.id,
    anchorClipId: caption.anchorClipId,
    moved,
  }),
  shortened: (from, to) => [
    {
      code: 'caption-shortened',
      severity: 'info',
      captionId: from.id,
      from: from.duration,
      to: to.duration,
    },
  ],
  removed: (caption) => ({
    code: 'caption-removed',
    severity: 'warning',
    captionId: caption.id,
    reason: 'same-start',
  }),
};

const narrationKind: ItemKind<NarrationClip> = {
  length: (clip) => clip.out - clip.in,
  withLength: (clip, length) => fitFades({ ...clip, out: clip.in + length }, length),
  reanchored: (clip, moved) => ({
    code: 'narration-reanchored',
    severity: 'info',
    clipId: clip.id,
    anchorClipId: clip.anchorClipId,
    moved,
  }),
  shortened: (from, to) => {
    const notices: Notice[] = [
      {
        code: 'narration-shortened',
        severity: 'info',
        clipId: from.id,
        from: from.out - from.in,
        to: to.out - to.in,
      },
    ];
    if (to.fadeIn !== from.fadeIn || to.fadeOut !== from.fadeOut) {
      notices.push({
        code: 'fades-shortened',
        severity: 'info',
        clipId: from.id,
        fadeIn: to.fadeIn,
        fadeOut: to.fadeOut,
      });
    }
    return notices;
  },
  removed: (clip) => ({
    code: 'narration-removed',
    severity: 'warning',
    clipId: clip.id,
    reason: 'same-start',
  }),
};

function anchorIndexOf(placement: Placement, item: Anchored): number {
  const index = placement.indexOf.get(item.anchorClipId);
  if (index === undefined) return invalidArgument(`no clip "${item.anchorClipId}" to anchor to`);
  return index;
}

/** A3: an item whose offset no longer fits its anchor moves to the clip that contains its start. */
function reanchorItems<T extends Anchored>(
  items: readonly T[],
  placement: Placement,
  kind: ItemKind<T>,
): { readonly items: readonly T[]; readonly notices: readonly Notice[] } {
  const notices: Notice[] = [];
  const result = items.map((item) => {
    const anchorIndex = anchorIndexOf(placement, item);
    if (item.offset < (placement.durations[anchorIndex] ?? 0)) return item;

    // BigInt: the start of an item may lie beyond Number.MAX_SAFE_INTEGER (a loaded offset need not fit the new anchor).
    const start = BigInt(placement.starts[anchorIndex] ?? 0) + BigInt(item.offset);
    const last = placement.clipIds.length - 1;
    const lastEnd = BigInt(placement.starts[last] ?? 0) + BigInt(placement.durations[last] ?? 0);

    let target = last;
    let offset = (placement.durations[last] ?? 1) - 1;
    const moved = start >= lastEnd;
    if (!moved) {
      while (BigInt(placement.starts[target] ?? 0) > start) target -= 1;
      offset = Number(start - BigInt(placement.starts[target] ?? 0));
    }
    const reanchored = { ...item, anchorClipId: placement.clipIds[target] as ClipId, offset };
    notices.push(kind.reanchored(reanchored, moved));
    return reanchored;
  });
  return notices.length === 0 ? { items, notices } : { items: result, notices };
}

/** A4 (ADR-0011): the earlier item gives way; it is removed only when it starts where the next one starts. */
function resolveOverlaps<T extends Anchored>(
  items: readonly T[],
  placement: Placement,
  kind: ItemKind<T>,
): { readonly items: readonly T[]; readonly notices: readonly Notice[] } {
  const order = items
    .map((item, index) => ({
      index,
      start: (placement.starts[anchorIndexOf(placement, item)] ?? 0) + item.offset,
    }))
    .sort((a, b) => a.start - b.start || a.index - b.index);

  const shortened = new Map<number, T>();
  const removed = new Set<number>();
  const notices: Notice[] = [];
  order.forEach((entry, position) => {
    const next = order[position + 1];
    const item = items[entry.index];
    if (next === undefined || item === undefined) return;
    // The gap, not an end time: an end may lie beyond Number.MAX_SAFE_INTEGER.
    const gap = next.start - entry.start;
    if (kind.length(item) <= gap) return;
    if (gap === 0) {
      removed.add(entry.index);
      notices.push(kind.removed(item));
      return;
    }
    const shorter = kind.withLength(item, gap);
    shortened.set(entry.index, shorter);
    notices.push(...kind.shortened(item, shorter));
  });

  if (notices.length === 0) return { items, notices };
  const result = items.flatMap((item, index) =>
    removed.has(index) ? [] : [shortened.get(index) ?? item],
  );
  return { items: result, notices };
}

/** The clip that takes a removed anchor's place: the first remaining clip after it before the command, else the last one before it (A2). */
function replacementAnchor(
  beforeIds: readonly ClipId[],
  remaining: ReadonlySet<string>,
  anchorClipId: ClipId,
  fallback: ClipId,
): ClipId {
  const at = beforeIds.indexOf(anchorClipId);
  for (let index = at + 1; index < beforeIds.length; index += 1) {
    const candidate = beforeIds[index];
    if (candidate !== undefined && remaining.has(candidate)) return candidate;
  }
  for (let index = at - 1; index >= 0; index -= 1) {
    const candidate = beforeIds[index];
    if (candidate !== undefined && remaining.has(candidate)) return candidate;
  }
  return fallback;
}

/**
 * A1 to A5, in the order of C7: removed anchors, re-anchoring, overlaps. `before` supplies the order of the
 * sequence before the command; `after` is the project the command made, whose transitions already fit (C6).
 * Returns `after` itself when nothing changes, and undefined when the movie would be too long to place (a rejection).
 */
export function settleAnchors(before: Project, after: Project): Settled | undefined {
  // Also the check that the sequence has a defined timing, whether or not there is anything to anchor.
  const placement = placementOf(after);
  if (placement === undefined) return undefined;
  const notices: Notice[] = [];
  const remaining = new Set<string>(after.sequence.map((clip) => clip.id));
  const beforeIds = before.sequence.map((clip) => clip.id);
  const firstRemaining = after.sequence[0]?.id;

  // A1: a caption whose anchor was removed is removed.
  let captions = after.captions;
  if (captions.some((caption) => !remaining.has(caption.anchorClipId))) {
    captions = captions.filter((caption) => {
      if (remaining.has(caption.anchorClipId)) return true;
      notices.push({
        code: 'caption-removed',
        severity: 'warning',
        captionId: caption.id,
        reason: 'anchor-removed',
      });
      return false;
    });
  }

  // A2: a narration clip whose anchor was removed follows the clip that takes its place, or goes with the last visual clip.
  let narration = after.narration.clips;
  if (narration.some((clip) => !remaining.has(clip.anchorClipId))) {
    const beforePlacement = placementOf(before);
    narration = narration.flatMap((clip) => {
      if (remaining.has(clip.anchorClipId)) return [clip];
      if (firstRemaining === undefined) {
        notices.push({
          code: 'narration-removed',
          severity: 'warning',
          clipId: clip.id,
          reason: 'no-visual-clips',
        });
        return [];
      }
      const anchorClipId = replacementAnchor(
        beforeIds,
        remaining,
        clip.anchorClipId,
        firstRemaining,
      );
      const duration = placement.durations[placement.indexOf.get(anchorClipId) ?? 0] ?? 1;
      const offset = Math.min(clip.offset, duration - 1);
      const reanchored = { ...clip, anchorClipId, offset };
      const oldStartOf = beforePlacement?.starts[beforeIds.indexOf(clip.anchorClipId)];
      // BigInt: an old start may lie beyond Number.MAX_SAFE_INTEGER; an unplaceable old movie counts as moved.
      const moved =
        oldStartOf === undefined ||
        BigInt(oldStartOf) + BigInt(clip.offset) !==
          BigInt(placement.starts[placement.indexOf.get(anchorClipId) ?? 0] ?? 0) + BigInt(offset);
      notices.push(narrationKind.reanchored(reanchored, moved));
      return [reanchored];
    });
  }

  const reanchoredCaptions = reanchorItems(captions, placement, captionKind);
  const reanchoredNarration = reanchorItems(narration, placement, narrationKind);
  const resolvedCaptions = resolveOverlaps(reanchoredCaptions.items, placement, captionKind);
  const resolvedNarration = resolveOverlaps(reanchoredNarration.items, placement, narrationKind);
  notices.push(
    ...reanchoredCaptions.notices,
    ...reanchoredNarration.notices,
    ...resolvedCaptions.notices,
    ...resolvedNarration.notices,
  );
  captions = resolvedCaptions.items;
  narration = resolvedNarration.items;

  if (captions === after.captions && narration === after.narration.clips) {
    return { project: after, notices };
  }
  return {
    project: {
      ...after,
      captions,
      narration:
        narration === after.narration.clips
          ? after.narration
          : { ...after.narration, clips: narration },
    },
    notices,
  };
}
