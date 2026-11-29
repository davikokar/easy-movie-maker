import type { Asset, AssetId, AssetKind, Project, VisualClip } from '../model/index';
import { isPresetId } from '../model/ids';
import { CURRENT_SCHEMA_VERSION, ProjectModelError } from '../project-file/index';
import { effectiveDurations, forEachProjectId } from '../project-file/validate';
import { TimingError, effectiveDuration } from '../timing/index';
import type { Micros, SourceTimeMapping } from '../timing/index';
import { isMicros } from '../timing/micros';
import type { CommandApplied, CommandRejected, Notice, Rejection } from './types';

/** C2: a project of another schema version is never edited. */
export function assertCurrentVersion(project: Project): void {
  if (project.schemaVersion !== CURRENT_SCHEMA_VERSION) {
    throw new ProjectModelError(
      'not-current-version',
      `cannot edit schema version ${project.schemaVersion}; this app edits version ${CURRENT_SCHEMA_VERSION}`,
    );
  }
}

export function invalidArgument(message: string): never {
  throw new ProjectModelError('invalid-argument', message);
}

/** A time that could be stored (R6); `-0` is accepted and returned as 0. */
export function requireMicros(value: number, label: string): Micros {
  if (!isMicros(value))
    invalidArgument(`${label} must be a non-negative safe integer, got ${value}`);
  return value + 0;
}

/** An integer from 0 to `max`, both included. */
export function requireIndex(value: number, max: number, label: string): number {
  if (!Number.isInteger(value) || value < 0 || value > max) {
    invalidArgument(`${label} must be an integer from 0 to ${max}, got ${value}`);
  }
  return value;
}

export function requireDistinct(ids: readonly string[], label: string): void {
  if (new Set(ids).size !== ids.length) invalidArgument(`${label} repeats an ID`);
}

/** S4: a well-formed versioned preset ID; whether the app knows it does not matter. */
export function requirePresetId(id: string, label: string): void {
  if (typeof id !== 'string' || !isPresetId(id)) {
    invalidArgument(
      `${label} is not a versioned preset ID of at most 64 characters: ${String(id)}`,
    );
  }
}

/** An item that exists but is not what the command works on. */
export function wrongKind(id: string, expected: string): never {
  throw new ProjectModelError('wrong-kind', `"${id}" is not ${expected}`);
}

/** Throws `unknown-id` for an ID that names nothing in the project, `wrong-kind` for one that names something else. */
export function failLookup(project: Project, id: string, expected: string): never {
  let used = false;
  forEachProjectId(project, (candidate) => {
    if (candidate === id) used = true;
  });
  throw new ProjectModelError(
    used ? 'wrong-kind' : 'unknown-id',
    used ? `"${id}" is not ${expected}` : `no ${expected} "${id}"`,
  );
}

export function findAsset<K extends AssetKind>(
  project: Project,
  assetId: string,
  kind: K,
): Extract<Asset, { readonly kind: K }> {
  const asset = Object.hasOwn(project.assets, assetId)
    ? project.assets[assetId as AssetId]
    : undefined;
  if (asset?.kind !== kind) return failLookup(project, assetId, `${kind} asset`);
  return asset as Extract<Asset, { readonly kind: K }>;
}

export function findVisualClip(
  project: Project,
  clipId: string,
): { readonly clip: VisualClip; readonly index: number } {
  const index = project.sequence.findIndex((clip) => clip.id === clipId);
  const clip = project.sequence[index];
  if (clip === undefined) return failLookup(project, clipId, 'visual clip');
  return { clip, index };
}

/** Effective durations of the sequence (I7); a clip without a defined one is a programming error here. */
export function sequenceDurations(project: Project): Micros[] {
  return effectiveDurations(project).map(
    (duration, index) => duration ?? invalidArgument(`sequence[${index}] has no defined duration`),
  );
}

/** `effectiveDuration`, or undefined when the speed makes it exceed Number.MAX_SAFE_INTEGER. */
export function videoDuration(mapping: SourceTimeMapping): Micros | undefined {
  try {
    return effectiveDuration(mapping);
  } catch (error) {
    if (!(error instanceof TimingError)) throw error;
    if (error.code === 'unsafe-integer') return undefined;
    return invalidArgument(error.message);
  }
}

/** `project` with `sequence[index]` replaced; every other clip keeps its identity (C3). */
export function replaceClip(project: Project, index: number, clip: VisualClip): Project {
  return {
    ...project,
    sequence: project.sequence.map((existing, position) => (position === index ? clip : existing)),
  };
}

/** A copy of `value` without `key`, for removing an optional property of a readonly object. */
export function without<T extends object, K extends keyof T>(value: T, key: K): Omit<T, K> {
  return Object.fromEntries(Object.entries(value).filter(([name]) => name !== key)) as Omit<T, K>;
}

export function applied(
  project: Project,
  notices: readonly Notice[] = [],
  created: readonly string[] = [],
): CommandApplied {
  return { ok: true, project, notices, created };
}

export function rejected(rejection: Rejection): CommandRejected {
  return { ok: false, rejection };
}
