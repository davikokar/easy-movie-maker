import { z } from 'zod';

import { asAssetId, asClipId } from '../model/ids';
import type { Project } from '../model/index';
import { isMicros } from '../timing/micros';
import { formatPath } from './errors';
import type { ProjectIssue, ProjectIssueCode } from './errors';

// The only module that imports Zod. Nothing exported from here, or from the package, is a Zod type.

type Path = readonly (string | number)[];

/** What a single value's check returns: the value to keep, or the issue to report. */
type Check<T> =
  { readonly value: T } | { readonly code: ProjectIssueCode; readonly detail: string };

/** A value checked by our own function, so each failure has our code and a detail (S8). */
function leaf<T>(check: (value: unknown) => Check<T>) {
  return z.unknown().transform((value, ctx): T => {
    const result = check(value);
    if ('code' in result) {
      ctx.issues.push({
        code: 'custom',
        input: value,
        message: result.detail,
        params: { projectCode: result.code },
      });
      return z.NEVER;
    }
    return result.value;
  });
}

const typeIssue = (expected: string) =>
  ({ code: 'invalid-type', detail: `expected ${expected}` }) as const;

/** Integer microseconds (S1); `-0` is stored as 0. */
function micros(positive: boolean) {
  return leaf<number>((value) => {
    if (typeof value !== 'number') return typeIssue('a number of microseconds');
    if (!isMicros(value)) {
      return {
        code: 'invalid-micros',
        detail: `expected a non-negative safe integer, got ${value}`,
      };
    }
    if (positive && value === 0) return { code: 'out-of-range', detail: 'expected more than 0' };
    return { value: value + 0 };
  });
}

/** A finite number in a range (S2); `-0` is stored as 0. */
function numberWhere(description: string, accepts: (value: number) => boolean) {
  return leaf<number>((value) => {
    if (typeof value !== 'number') return typeIssue('a number');
    if (!Number.isFinite(value) || !accepts(value)) {
      return { code: 'out-of-range', detail: `expected ${description}, got ${value}` };
    }
    return { value: value + 0 };
  });
}

const volume = numberWhere('a number from 0 to 2', (n) => n >= 0 && n <= 2);
const unitInterval = numberWhere('a number from 0 to 1', (n) => n >= 0 && n <= 1);
const positiveNumber = numberWhere('a number greater than 0', (n) => n > 0);
const nonNegativeNumber = numberWhere('a number of at least 0', (n) => n >= 0);
const textSize = numberWhere('a number greater than 0 and at most 1', (n) => n > 0 && n <= 1);

const positiveSafeInteger = leaf<number>((value) => {
  if (typeof value !== 'number') return typeIssue('a number');
  if (!Number.isSafeInteger(value) || value <= 0) {
    return { code: 'out-of-range', detail: `expected a positive safe integer, got ${value}` };
  }
  return { value };
});

function oneOf<const T extends readonly (string | number)[]>(allowed: T) {
  return leaf<T[number]>((value) => {
    const match = allowed.find((candidate) => candidate === value);
    if (match === undefined) {
      return { code: 'invalid-value', detail: `expected one of ${allowed.join(', ')}` };
    }
    return { value: match };
  });
}

function stringWhere<T extends string = string>(
  description: string,
  accepts: (value: string) => boolean,
  brand: (value: string) => T,
) {
  return leaf<T>((value) => {
    if (typeof value !== 'string') return typeIssue('a string');
    if (!accepts(value)) return { code: 'invalid-format', detail: `expected ${description}` };
    return { value: brand(value) };
  });
}

const plain = (value: string): string => value;

const anyString = stringWhere('a string', () => true, plain);
const nonEmptyString = stringWhere('a non-empty string', (s) => s.length > 0, plain);

const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;
const ID_DESCRIPTION = '1 to 64 letters, digits, "_" or "-", starting with a letter or digit';
const idString = stringWhere(ID_DESCRIPTION, (s) => ID_PATTERN.test(s), plain);
const assetId = stringWhere(ID_DESCRIPTION, (s) => ID_PATTERN.test(s), asAssetId);
const clipId = stringWhere(ID_DESCRIPTION, (s) => ID_PATTERN.test(s), asClipId);

const PRESET_ID_PATTERN =
  /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*(?:\.[a-z][a-z0-9]*(?:-[a-z0-9]+)*)*@[1-9][0-9]*$/;
const presetId = stringWhere(
  'a versioned preset ID of at most 64 characters, such as "transition.wipe.bow-tie-horizontal@1"',
  (s) => s.length <= 64 && PRESET_ID_PATTERN.test(s),
  plain,
);

const FONT_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const fontId = stringWhere(
  'a lowercase kebab-case font ID of 1 to 64 characters',
  (s) => s.length <= 64 && FONT_ID_PATTERN.test(s),
  plain,
);

const color = stringWhere('a lowercase "#rrggbb" color', (s) => /^#[0-9a-f]{6}$/.test(s), plain);

const FINGERPRINT_PATTERN = /^fp1-(0|[1-9][0-9]*)-[0-9a-f]{64}$/;
const fingerprint = stringWhere(
  'a fingerprint "fp1-<size>-<64 lowercase hex digits>"',
  (s) => {
    if (!FINGERPRINT_PATTERN.test(s)) return false;
    const size = s.split('-')[1] ?? '';
    return Number.isSafeInteger(Number(size));
  },
  plain,
);

const flag = leaf<boolean>((value) =>
  typeof value === 'boolean' ? { value } : typeIssue('true or false'),
);

const presetParamValue = leaf<number | string | boolean>((value) => {
  if (typeof value === 'string' || typeof value === 'boolean') return { value };
  if (typeof value !== 'number') return typeIssue('a number, string, or boolean');
  if (!Number.isFinite(value)) return { code: 'out-of-range', detail: `expected a finite number` };
  return { value: value + 0 };
});

const rotation = oneOf([0, 90, 180, 270] as const);
const mediaFit = oneOf(['fit', 'fill'] as const);
const audioFade = oneOf(['none', 'slow', 'medium', 'fast'] as const);

function buildProjectSchema(strict: boolean) {
  // Strict: an unknown key is an issue (S6). Lenient: unknown keys are dropped.
  function obj<S extends z.core.$ZodShape>(shape: S): z.ZodObject<S, z.core.$strip> {
    return strict ? z.strictObject(shape) : z.object(shape);
  }

  const rect = obj({
    x: nonNegativeNumber,
    y: nonNegativeNumber,
    width: positiveNumber,
    height: positiveNumber,
  });

  const presetRef = obj({
    id: presetId,
    params: z.optional(z.record(z.string(), presetParamValue)),
  });

  const transition = obj({
    id: presetId,
    params: z.optional(z.record(z.string(), presetParamValue)),
    duration: micros(true),
  });

  const textBlock = obj({
    content: anyString,
    fontId,
    size: textSize,
    color,
    bold: flag,
    italic: flag,
    align: oneOf(['left', 'center', 'right'] as const),
    box: rect,
    entry: z.optional(presetRef),
    exit: z.optional(presetRef),
  });

  const visualBase = {
    id: clipId,
    transitionIn: z.optional(transition),
    effects: z.array(presetRef),
    entryFade: z.optional(presetRef),
    exitFade: z.optional(presetRef),
  };

  const photoClip = obj({
    kind: z.literal('photo'),
    ...visualBase,
    assetId,
    duration: micros(true),
    rotation,
    fit: z.optional(mediaFit),
    panZoom: z.optional(obj({ presetId, start: rect, end: rect })),
  });

  const videoClip = obj({
    kind: z.literal('video'),
    ...visualBase,
    assetId,
    in: micros(false),
    out: micros(false),
    speed: positiveNumber,
    pitch: oneOf(['preserve', 'shift'] as const),
    audioEnabled: flag,
    volume,
    audioFadeIn: audioFade,
    audioFadeOut: audioFade,
    rotation,
    fit: z.optional(mediaFit),
    stabilization: z.optional(obj({ enabled: flag, strength: unitInterval })),
  });

  const textClip = obj({
    kind: z.literal('text'),
    ...visualBase,
    duration: micros(true),
    background: color,
    text: textBlock,
  });

  const caption = obj({
    id: idString,
    anchorClipId: clipId,
    offset: micros(false),
    duration: micros(true),
    text: textBlock,
  });

  const audioBase = {
    id: clipId,
    assetId,
    in: micros(false),
    out: micros(false),
    fadeIn: micros(false),
    fadeOut: micros(false),
    volume,
  };

  const musicClip = obj({ ...audioBase, start: micros(false) });
  const narrationClip = obj({ ...audioBase, anchorClipId: clipId, offset: micros(false) });

  const audioStream = {
    codec: nonEmptyString,
    sampleRate: positiveSafeInteger,
    channels: positiveSafeInteger,
  };

  const locations = obj({
    windows: z.optional(nonEmptyString),
    macos: z.optional(nonEmptyString),
    linux: z.optional(nonEmptyString),
    android: z.optional(nonEmptyString),
  }).superRefine((value, ctx) => {
    if (Object.values(value).every((location) => location === undefined)) {
      ctx.addIssue({
        code: 'custom',
        message: 'expected at least one location',
        params: { projectCode: 'too-few' satisfies ProjectIssueCode },
      });
    }
  });

  const assetBase = { id: assetId, fingerprint, fileName: nonEmptyString, locations };

  const photoAsset = obj({
    kind: z.literal('photo'),
    ...assetBase,
    metadata: obj({
      mimeType: nonEmptyString,
      width: positiveSafeInteger,
      height: positiveSafeInteger,
      orientation: oneOf([1, 2, 3, 4, 5, 6, 7, 8] as const),
    }),
  });

  const videoAsset = obj({
    kind: z.literal('video'),
    ...assetBase,
    metadata: obj({
      mimeType: nonEmptyString,
      duration: micros(true),
      width: positiveSafeInteger,
      height: positiveSafeInteger,
      rotation,
      frameRate: z.optional(obj({ num: positiveSafeInteger, den: positiveSafeInteger })),
      videoCodec: nonEmptyString,
      audio: z.optional(obj(audioStream)),
    }),
  });

  const audioAsset = obj({
    kind: z.literal('audio'),
    ...assetBase,
    metadata: obj({ mimeType: nonEmptyString, duration: micros(true), ...audioStream }),
  });

  return obj({
    schemaVersion: positiveSafeInteger,
    id: idString,
    name: anyString,
    canvas: obj({
      aspect: obj({ w: positiveSafeInteger, h: positiveSafeInteger }),
      background: oneOf(['black', 'white'] as const),
    }),
    defaultFit: mediaFit,
    assets: z.record(assetId, z.discriminatedUnion('kind', [photoAsset, videoAsset, audioAsset])),
    sequence: z.array(z.discriminatedUnion('kind', [photoClip, videoClip, textClip])),
    captions: z.array(caption),
    music: z.array(obj({ id: idString, volume, clips: z.array(musicClip) })).min(1),
    narration: obj({ volume, clips: z.array(narrationClip) }),
    ducking: obj({ enabled: flag, amount: unitInterval }),
  });
}

const strictSchema = buildProjectSchema(true);
const lenientSchema = buildProjectSchema(false);

/** What the schema produces. Kept for the type-level test that holds it to the model (M2). */
export type ParsedProject = z.output<ReturnType<typeof buildProjectSchema>>;

function toJsonPath(path: readonly PropertyKey[]): Path {
  return path.map((part) => (typeof part === 'number' ? part : String(part)));
}

function expectedType(zodType: string): string {
  switch (zodType) {
    case 'array':
      return 'an array';
    case 'object':
    case 'record':
      return 'an object';
    default:
      return 'another type';
  }
}

/** Core's own code and wording for a Zod issue (S8): Zod's message text is never used. */
function describeIssue(issue: z.core.$ZodIssue): {
  readonly code: ProjectIssueCode;
  readonly detail: string;
} {
  switch (issue.code) {
    case 'invalid_type':
      return { code: 'invalid-type', detail: `expected ${expectedType(issue.expected)}` };
    case 'invalid_union':
      return {
        code: 'invalid-value',
        detail: 'unknown value for a field with a fixed set of kinds',
      };
    case 'invalid_key':
      return { code: 'invalid-format', detail: 'a key that is not a valid ID' };
    case 'too_small':
      return {
        code: 'too-few',
        detail: `expected at least ${issue.minimum} ${issue.minimum === 1 ? 'item' : 'items'}`,
      };
    case 'custom': {
      // Our own checks (leaf, superRefine) set the message and the code themselves.
      const projectCode = (issue.params as { projectCode?: ProjectIssueCode } | undefined)
        ?.projectCode;
      if (projectCode !== undefined) return { code: projectCode, detail: issue.message };
      return { code: 'invalid-value', detail: 'not a valid value' };
    }
    // The schema cannot produce the other Zod codes; the union type still has them.
    default:
      return { code: 'invalid-value', detail: 'not a valid value' };
  }
}

function toProjectIssues(issue: z.core.$ZodIssue): readonly ProjectIssue[] {
  const path = toJsonPath(issue.path);
  if (issue.code === 'unrecognized_keys') {
    return issue.keys.map((key) => {
      const keyPath = [...path, key];
      return {
        code: 'unrecognized-key' as const,
        path: keyPath,
        message: `${formatPath(keyPath)}: unrecognized key`,
      };
    });
  }
  const { code, detail } = describeIssue(issue);
  return [{ code, path, message: `${formatPath(path)}: ${detail}` }];
}

/** An own key `__proto__` anywhere in parsed JSON (S7). Iterative, so a deeply nested input cannot overflow the stack. */
export function findForbiddenKeys(value: unknown): readonly ProjectIssue[] {
  interface Node {
    readonly value: unknown;
    readonly parent: Node | undefined;
    readonly key: string | number | undefined;
  }
  const issues: ProjectIssue[] = [];
  const stack: Node[] = [{ value, parent: undefined, key: undefined }];
  const pathOf = (node: Node): (string | number)[] => {
    const path: (string | number)[] = [];
    for (let at: Node | undefined = node; at?.key !== undefined; at = at.parent) path.push(at.key);
    return path.reverse();
  };

  for (let node = stack.pop(); node !== undefined; node = stack.pop()) {
    if (typeof node.value !== 'object' || node.value === null) continue;
    if (Array.isArray(node.value)) {
      node.value.forEach((item: unknown, index) =>
        stack.push({ value: item, parent: node, key: index }),
      );
      continue;
    }
    for (const key of Object.keys(node.value)) {
      const child: Node = {
        value: (node.value as Record<string, unknown>)[key],
        parent: node,
        key,
      };
      if (key === '__proto__') {
        const path = pathOf(child);
        issues.push({
          code: 'forbidden-key',
          path,
          message: `${formatPath(path)}: the key "__proto__" is not allowed`,
        });
      }
      stack.push(child);
    }
  }
  return issues;
}

export type SchemaResult =
  | { readonly ok: true; readonly project: Project }
  | { readonly ok: false; readonly issues: readonly ProjectIssue[] };

/** Checks one parsed JSON value against the schema, strictly or leniently (S6), and returns every issue (S8). */
export function checkProject(value: unknown, mode: 'strict' | 'lenient'): SchemaResult {
  const forbidden = findForbiddenKeys(value);
  if (forbidden.length > 0) return { ok: false, issues: forbidden };

  const result = (mode === 'strict' ? strictSchema : lenientSchema).safeParse(value);
  if (result.success) return { ok: true, project: result.data };
  return { ok: false, issues: result.error.issues.flatMap(toProjectIssues) };
}
