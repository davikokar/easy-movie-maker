import type { AssetId, AssetKind, Project, Rect, TextBlock } from '../model/index';
import { TimingError, effectiveDuration, sequenceTiming } from '../timing/index';
import { formatPath } from './errors';
import type { ProjectIssue, ProjectIssueCode } from './errors';

type Path = readonly (string | number)[];
type Report = (code: ProjectIssueCode, path: Path, detail: string) => void;

interface Interval {
  readonly start: bigint;
  readonly end: bigint;
  readonly path: Path;
}

/** Visits every ID that I1 requires to be unique, with its path. Internal: commands reuse it. */
export function forEachProjectId(project: Project, visit: (id: string, path: Path) => void): void {
  for (const key of Object.keys(project.assets)) {
    const asset = project.assets[key as AssetId];
    if (asset !== undefined) visit(asset.id, ['assets', key, 'id']);
  }
  project.sequence.forEach((clip, index) => visit(clip.id, ['sequence', index, 'id']));
  project.captions.forEach((caption, index) => visit(caption.id, ['captions', index, 'id']));
  project.music.forEach((track, trackIndex) => {
    visit(track.id, ['music', trackIndex, 'id']);
    track.clips.forEach((clip, index) =>
      visit(clip.id, ['music', trackIndex, 'clips', index, 'id']),
    );
  });
  project.narration.clips.forEach((clip, index) =>
    visit(clip.id, ['narration', 'clips', index, 'id']),
  );
}

function checkIds(project: Project, report: Report): void {
  const firstUse = new Map<string, Path>();
  forEachProjectId(project, (id, path) => {
    const earlier = firstUse.get(id);
    if (earlier === undefined) firstUse.set(id, path);
    else report('duplicate-id', path, `id "${id}" is already used at ${formatPath(earlier)}`);
  });
}

function checkAssets(project: Project, report: Report): void {
  const fingerprintOwners = new Map<string, string>();
  for (const key of Object.keys(project.assets)) {
    const asset = project.assets[key as AssetId];
    if (asset === undefined) continue;
    if (asset.id !== key) {
      report(
        'asset-key-mismatch',
        ['assets', key, 'id'],
        `id "${asset.id}" differs from its key "${key}"`,
      );
    }
    const owner = fingerprintOwners.get(asset.fingerprint);
    if (owner === undefined) fingerprintOwners.set(asset.fingerprint, key);
    else {
      report(
        'duplicate-fingerprint',
        ['assets', key, 'fingerprint'],
        `fingerprint is already used by assets.${owner}`,
      );
    }
  }
}

function checkAssetReference(
  project: Project,
  assetId: string,
  expected: AssetKind,
  path: Path,
  report: Report,
): void {
  const assetPath = [...path, 'assetId'];
  // Own properties only: "constructor" or "toString" must not resolve to something inherited.
  if (!Object.hasOwn(project.assets, assetId)) {
    report('missing-asset', assetPath, `no asset "${assetId}"`);
    return;
  }
  const asset = project.assets[assetId as AssetId];
  if (asset?.kind !== expected) {
    report(
      'asset-kind-mismatch',
      assetPath,
      `asset "${assetId}" is ${asset?.kind ?? 'unknown'}, expected ${expected}`,
    );
  }
}

function checkRect(rect: Rect, path: Path, report: Report): void {
  // One double addition each, as M6 says, so commands can use the same test.
  if (rect.x + rect.width > 1 || rect.y + rect.height > 1) {
    report('rect-out-of-bounds', path, 'the rectangle does not lie inside the 0 to 1 square');
  }
}

function checkTextBox(text: TextBlock, path: Path, report: Report): void {
  checkRect(text.box, [...path, 'box'], report);
}

/** Effective duration of each visual clip, or `undefined` where it is not defined (reported). */
function checkClipDurations(project: Project, report: Report): (number | undefined)[] {
  return project.sequence.map((clip, index) => {
    if (clip.kind !== 'video') {
      if (clip.duration >= 1) return clip.duration;
      report('empty-clip', ['sequence', index, 'duration'], 'duration is less than 1 µs');
      return undefined;
    }
    if (clip.out <= clip.in) return undefined;
    try {
      const duration = effectiveDuration(clip);
      if (duration >= 1) return duration;
      report(
        'empty-clip',
        ['sequence', index, 'speed'],
        `speed ${clip.speed} makes the clip shorter than 1 µs`,
      );
    } catch (error) {
      if (!(error instanceof TimingError)) throw error;
      report('invalid-timing', ['sequence', index, 'speed'], error.message);
    }
    return undefined;
  });
}

/** Effective duration of each visual clip, `undefined` where it is not defined (I7). Internal: commands reuse it. */
export function effectiveDurations(project: Project): readonly (number | undefined)[] {
  return checkClipDurations(project, () => undefined);
}

interface SequencePlacement {
  readonly durations: readonly (number | undefined)[];
  /** Start of each clip in the leading run of clips whose timing is defined. */
  readonly starts: readonly number[];
}

function checkSequenceTiming(project: Project, report: Report): SequencePlacement {
  const durations = checkClipDurations(project, report);

  let definedRun = project.sequence.length;
  project.sequence.forEach((clip, index) => {
    const own = durations[index];
    const previous = durations[index - 1];
    let defined = own !== undefined;
    const transition = clip.transitionIn?.duration ?? 0;
    const path = ['sequence', index, 'transitionIn', 'duration'];
    if (own !== undefined && transition > own) {
      report('transition-exceeds-clip', path, 'the transition is longer than its own clip');
      defined = false;
    }
    if (index > 0 && previous !== undefined && transition > previous) {
      report('transition-exceeds-clip', path, 'the transition is longer than the preceding clip');
      defined = false;
    }
    if (index > 0 && previous === undefined) defined = false;
    if (!defined) definedRun = Math.min(definedRun, index);
  });

  const timed = project.sequence.slice(0, definedRun).map((clip, index) => ({
    effectiveDuration: durations[index] ?? 0,
    transitionInDuration: clip.transitionIn?.duration ?? 0,
  }));
  try {
    return { durations, starts: sequenceTiming(timed).clipStarts };
  } catch (error) {
    if (!(error instanceof TimingError)) throw error;
    report('invalid-timing', ['sequence'], error.message);
    return { durations, starts: [] };
  }
}

function checkAudioClipRange(
  clip: {
    readonly in: number;
    readonly out: number;
    readonly fadeIn: number;
    readonly fadeOut: number;
  },
  path: Path,
  report: Report,
): boolean {
  if (clip.out <= clip.in) {
    report('invalid-range', [...path, 'out'], `out (${clip.out}) is not after in (${clip.in})`);
    return false;
  }
  if (clip.fadeIn + clip.fadeOut > clip.out - clip.in) {
    report(
      'fade-exceeds-clip',
      [...path, 'fadeOut'],
      'the fades together are longer than the clip',
    );
  }
  return true;
}

function reportOverlaps(intervals: readonly Interval[], report: Report): void {
  const sorted = [...intervals].sort((a, b) =>
    a.start < b.start ? -1 : a.start > b.start ? 1 : 0,
  );
  let latestEnd: bigint | undefined;
  for (const interval of sorted) {
    if (latestEnd !== undefined && interval.start < latestEnd) {
      report(
        'overlap',
        interval.path,
        `starts at ${interval.start} µs, before an earlier item ends at ${latestEnd} µs`,
      );
    }
    if (latestEnd === undefined || interval.end > latestEnd) latestEnd = interval.end;
  }
}

/** Returns the timeline start of an item anchored to a clip (ADR-0004), or `undefined` with an issue reported. */
function resolveAnchor(
  anchorClipId: string,
  offset: number,
  path: Path,
  anchors: ReadonlyMap<string, number>,
  placement: SequencePlacement,
  report: Report,
): number | undefined {
  const anchorIndex = anchors.get(anchorClipId);
  if (anchorIndex === undefined) {
    report(
      'missing-anchor',
      [...path, 'anchorClipId'],
      `no clip "${anchorClipId}" in the sequence`,
    );
    return undefined;
  }
  const anchorStart = placement.starts[anchorIndex];
  const anchorDuration = placement.durations[anchorIndex];
  if (anchorStart === undefined || anchorDuration === undefined) return undefined;
  if (offset >= anchorDuration) {
    report(
      'offset-out-of-range',
      [...path, 'offset'],
      `offset ${offset} is not less than the anchor's effective duration ${anchorDuration}`,
    );
    return undefined;
  }
  return anchorStart + offset;
}

function interval(start: number, length: number, path: Path): Interval {
  return { start: BigInt(start), end: BigInt(start) + BigInt(length), path };
}

/** Every invariant that relates two or more values (I1 to I11). Returns all issues in a stable order. */
export function validateProject(project: Project): readonly ProjectIssue[] {
  const issues: ProjectIssue[] = [];
  const report: Report = (code, path, detail) => {
    issues.push({ code, path, message: `${formatPath(path)}: ${detail}` });
  };

  checkIds(project, report);
  checkAssets(project, report);

  project.sequence.forEach((clip, index) => {
    const path = ['sequence', index];
    if (clip.kind === 'photo') {
      checkAssetReference(project, clip.assetId, 'photo', path, report);
      if (clip.panZoom !== undefined) {
        checkRect(clip.panZoom.start, [...path, 'panZoom', 'start'], report);
        checkRect(clip.panZoom.end, [...path, 'panZoom', 'end'], report);
      }
    } else if (clip.kind === 'video') {
      checkAssetReference(project, clip.assetId, 'video', path, report);
      if (clip.out <= clip.in) {
        report('invalid-range', [...path, 'out'], `out (${clip.out}) is not after in (${clip.in})`);
      }
    } else {
      checkTextBox(clip.text, [...path, 'text'], report);
    }
  });

  const placement = checkSequenceTiming(project, report);
  const anchors = new Map<string, number>();
  project.sequence.forEach((clip, index) => {
    if (!anchors.has(clip.id)) anchors.set(clip.id, index);
  });

  const captionIntervals: Interval[] = [];
  project.captions.forEach((caption, index) => {
    const path = ['captions', index];
    checkTextBox(caption.text, [...path, 'text'], report);
    const start = resolveAnchor(
      caption.anchorClipId,
      caption.offset,
      path,
      anchors,
      placement,
      report,
    );
    if (start !== undefined) {
      captionIntervals.push(interval(start, caption.duration, [...path, 'offset']));
    }
  });
  reportOverlaps(captionIntervals, report);

  project.music.forEach((track, trackIndex) => {
    const intervals: Interval[] = [];
    track.clips.forEach((clip, index) => {
      const path = ['music', trackIndex, 'clips', index];
      checkAssetReference(project, clip.assetId, 'audio', path, report);
      if (checkAudioClipRange(clip, path, report)) {
        intervals.push(interval(clip.start, clip.out - clip.in, [...path, 'start']));
      }
    });
    reportOverlaps(intervals, report);
  });

  const narrationIntervals: Interval[] = [];
  project.narration.clips.forEach((clip, index) => {
    const path = ['narration', 'clips', index];
    checkAssetReference(project, clip.assetId, 'audio', path, report);
    const rangeOk = checkAudioClipRange(clip, path, report);
    const start = resolveAnchor(clip.anchorClipId, clip.offset, path, anchors, placement, report);
    if (rangeOk && start !== undefined) {
      narrationIntervals.push(interval(start, clip.out - clip.in, [...path, 'offset']));
    }
  });
  reportOverlaps(narrationIntervals, report);

  return issues;
}
