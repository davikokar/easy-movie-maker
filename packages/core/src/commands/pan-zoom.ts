import type { ClipId, Project, Rect, VisualClip } from '../model/index';
import {
  applied,
  assertCurrentVersion,
  findVisualClip,
  invalidArgument,
  replaceClip,
  requirePresetId,
  without,
  wrongKind,
} from './guards';
import { settledResult } from './settle';
import type { CommandResult, PanZoom } from './types';

/** M6: finite, `x` and `y` at least 0, a positive size, inside the unit square (one double addition each, as `validateProject`). */
function checkedRect(rect: Rect, label: string): Rect {
  const { x, y, width, height } = rect;
  const finite = [x, y, width, height].every((value) => Number.isFinite(value));
  if (
    !finite ||
    x < 0 ||
    y < 0 ||
    !(width > 0) ||
    !(height > 0) ||
    x + width > 1 ||
    y + height > 1
  ) {
    invalidArgument(`${label} is not a rectangle inside the unit square`);
  }
  // `+ 0` stores -0 as 0.
  return { x: x + 0, y: y + 0, width, height };
}

function sameRect(a: Rect, b: Rect): boolean {
  return a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;
}

/** K8: sets or removes a photo clip's Pan & Zoom; timing does not change. */
export function setPanZoom(
  project: Project,
  args: { readonly clipId: ClipId; readonly panZoom: PanZoom | undefined },
): CommandResult {
  assertCurrentVersion(project);
  const { clip, index } = findVisualClip(project, args.clipId);
  if (clip.kind !== 'photo') return wrongKind(clip.id, 'a photo clip');

  const requested = args.panZoom;
  if (requested === undefined) {
    if (clip.panZoom === undefined) return applied(project);
    return settledResult(
      project,
      replaceClip(project, index, without(clip, 'panZoom') as VisualClip),
    );
  }

  requirePresetId(requested.presetId, 'panZoom.presetId');
  const panZoom: PanZoom = {
    presetId: requested.presetId,
    start: checkedRect(requested.start, 'panZoom.start'),
    end: checkedRect(requested.end, 'panZoom.end'),
  };
  const current = clip.panZoom;
  if (
    current !== undefined &&
    current.presetId === panZoom.presetId &&
    sameRect(current.start, panZoom.start) &&
    sameRect(current.end, panZoom.end)
  ) {
    return applied(project);
  }
  return settledResult(project, replaceClip(project, index, { ...clip, panZoom }));
}
