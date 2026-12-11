import { describe, expect, it } from 'vitest';

import { without } from '../commands/guards';
import {
  addAssets,
  addClips,
  addMusicClip,
  moveMusicClip,
  removeClips,
  reorderClips,
  setClipDuration,
  setPanZoom,
  setTransition,
  trimClip,
  trimMusicClip,
} from '../commands/index';
import type { CommandContext, CommandName, CommandResult, NewAsset } from '../commands/index';
import { canUndo, createHistory, currentRevision, execute, undo } from '../history/index';
import { asAssetId, asClipId } from '../model/index';
import type {
  AudioAsset,
  Caption,
  ClipId,
  NarrationClip,
  PhotoAsset,
  PhotoClip,
  Project,
  VideoAsset,
  VideoClip,
} from '../model/index';
import { FIXTURES } from '../project-file/fixtures/index';
import { parseProjectFile, validateProject } from '../project-file/index';
import type { ProjectModelErrorCode } from '../project-file/index';
import { createCompiler, gainAt } from './index';
import type {
  ClipLayer,
  CompileContext,
  CompileMode,
  Diagnostic,
  EditPlan,
  PresetSlot,
} from './index';
import { placeMovie } from './placement';

const S = 1_000_000;
const MODES: readonly CompileMode[] = ['preview', 'export'];

function fixtureProject(name: string): Project {
  const fixture = FIXTURES.find((candidate) => candidate.name === name);
  const result = parseProjectFile(fixture?.text ?? '');
  if (!result.ok) throw new Error(`fixture ${name} does not load`);
  return result.project;
}

function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(deepFreeze);
  }
  return value;
}

function rejectedWith(code: ProjectModelErrorCode): unknown {
  return expect.objectContaining({ name: 'ProjectModelError', code });
}

/** A small seeded generator (mulberry32), so a failing walk can be replayed. */
function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/** A deterministic answer per string, so a context gives the same answer for the same arguments (E3). */
function hash(text: string): number {
  let value = 17;
  for (let index = 0; index < text.length; index += 1) {
    value = (Math.imul(value, 31) + text.charCodeAt(index)) | 0;
  }
  return value >>> 0;
}

interface ContextOptions {
  readonly missing?: (assetId: string) => boolean;
  /** The preview resolves these assets to a proxy; an export never does. */
  readonly proxied?: (assetId: string) => boolean;
  readonly known?: (id: string, slot: PresetSlot) => boolean;
}

/** A resolver mapping every asset to `asset:<id>` unless told otherwise, and a lookup that knows every preset. */
function makeContext(options: ContextOptions = {}) {
  const calls: string[] = [];
  const context: CompileContext = {
    resolveAsset: (asset, mode) => {
      calls.push(`${mode}:${asset.id}`);
      if (options.missing?.(asset.id) === true) return undefined;
      const proxy = mode === 'preview' && options.proxied?.(asset.id) === true;
      return { variant: proxy ? 'proxy' : 'original', source: `asset:${asset.id}` };
    },
    isKnownPreset: (id, slot) => options.known?.(id, slot) ?? true,
  };
  return { context, calls };
}

function plainProblems(value: unknown, path: string, seen: Set<object>, problems: string[]): void {
  if (typeof value === 'string' || typeof value === 'boolean') return;
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || Object.is(value, -0)) problems.push(`${path} is ${value}`);
    return;
  }
  if (typeof value !== 'object' || value === null) {
    problems.push(`${path} is ${value === null ? 'null' : typeof value}`);
    return;
  }
  if (seen.has(value)) return;
  seen.add(value);
  if (Array.isArray(value)) {
    value.forEach((item, index) => plainProblems(item, `${path}[${index}]`, seen, problems));
    return;
  }
  const prototype: unknown = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype) problems.push(`${path} is not a plain object`);
  for (const [key, item] of Object.entries(value)) {
    plainProblems(item, `${path}.${key}`, seen, problems);
  }
}

/** E6: plain objects, arrays, strings, finite numbers (no -0), and booleans; no `undefined` value. */
function notPlainData(plan: EditPlan): string[] {
  const problems: string[] = [];
  plainProblems(plan, 'plan', new Set(), problems);
  return problems;
}

const AUDIO_KIND_RANK = { video: 0, music: 1, narration: 2 };

/** Every structural invariant of a plan for the revision it was compiled from; each violation is one string. */
function planProblems(project: Project, plan: EditPlan): string[] {
  const problems: string[] = [];
  const check = (holds: boolean, text: string): void => {
    if (!holds) problems.push(text);
  };
  const placed = placeMovie(project);
  if (!placed.ok) return ['the movie cannot be placed'];
  const sequence = placed.project.sequence;

  // The movie lasts the sum of the clips minus the overlaps of the transitions between clips.
  let expectedDuration = 0;
  sequence.forEach((clip, index) => {
    const overlap = index > 0 ? (clip.transitionIn?.duration ?? 0) : 0;
    expectedDuration += (placed.durations[index] ?? 0) - overlap;
  });
  check(
    plan.duration === expectedDuration,
    `duration ${plan.duration}, expected ${expectedDuration}`,
  );
  check(plan.canvas === project.canvas, 'the canvas is not the stored one');

  // V1: segments tile [0, duration).
  if (plan.visual.length === 0) {
    check(plan.duration === 0 && sequence.length === 0, 'a movie with clips has no segment');
  }
  let previousEnd = 0;
  const layerOf = new Map<string, ClipLayer>();
  plan.visual.forEach((segment, index) => {
    check(
      segment.start === previousEnd,
      `segment ${index} starts at ${segment.start}, not ${previousEnd}`,
    );
    check(segment.end > segment.start, `segment ${index} is empty`);
    previousEnd = segment.end;

    const clipIndex = sequence.findIndex((clip) => clip.id === segment.layer.clipId);
    check(clipIndex >= 0, `segment ${index} shows an unknown clip`);
    const clipStart = placed.clipStarts[clipIndex] ?? 0;
    const clipEnd = clipStart + (placed.durations[clipIndex] ?? 0);
    check(
      segment.layer.start === clipStart && segment.layer.end === clipEnd,
      `layer of segment ${index} is [${segment.layer.start}, ${segment.layer.end}), clip is [${clipStart}, ${clipEnd})`,
    );
    check(
      segment.start >= segment.layer.start && segment.end <= segment.layer.end,
      `segment ${index} leaves its layer`,
    );
    const known = layerOf.get(segment.layer.clipId);
    check(
      known === undefined || known === segment.layer,
      `clip ${segment.layer.clipId} has two layers`,
    );
    layerOf.set(segment.layer.clipId, segment.layer);

    const { transition } = segment;
    if (transition !== undefined) {
      check(
        transition.start === segment.start && transition.end === segment.end,
        `transition of segment ${index} is not the segment`,
      );
      const { outgoing } = transition;
      if (clipIndex === 0) {
        check(outgoing.kind === 'background', `first clip transitions from ${outgoing.kind}`);
      } else {
        const previous = sequence[clipIndex - 1];
        check(
          outgoing.kind !== 'background' &&
            outgoing.clipId === previous?.id &&
            outgoing.end ===
              (placed.clipStarts[clipIndex - 1] ?? 0) + (placed.durations[clipIndex - 1] ?? 0),
          `transition of segment ${index} has the wrong outgoing layer`,
        );
      }
    }
  });
  if (plan.visual.length > 0) {
    check(previousEnd === plan.duration, `segments end at ${previousEnd}, not ${plan.duration}`);
  }
  check(layerOf.size === sequence.length, 'a clip has no segment');

  // V3, E5: a caption is listed in exactly the segments it meets, with its whole interval cut at the end of the movie.
  const captions = new Map<string, { start: number; end: number }>();
  placed.project.captions.forEach((caption, index) => {
    const start = placed.captionStarts[index] ?? 0;
    captions.set(caption.id, { start, end: Math.min(start + caption.duration, plan.duration) });
  });
  plan.visual.forEach((segment, index) => {
    const expected = placed.project.captions
      .filter((caption) => {
        const interval = captions.get(caption.id);
        return (
          interval !== undefined && interval.start < segment.end && interval.end > segment.start
        );
      })
      .map((caption) => caption.id);
    const sorted = [...expected].sort(
      (a, b) => (captions.get(a)?.start ?? 0) - (captions.get(b)?.start ?? 0),
    );
    check(
      segment.captions.map((layer) => layer.captionId).join() === sorted.join(),
      `segment ${index} lists captions [${segment.captions.map((layer) => layer.captionId)}], expected [${sorted}]`,
    );
    for (const layer of segment.captions) {
      const interval = captions.get(layer.captionId);
      check(
        interval?.start === layer.start && interval.end === layer.end,
        `caption ${layer.captionId} has the wrong interval`,
      );
      check(layer.end <= plan.duration, `caption ${layer.captionId} ends after the movie`);
    }
  });

  // G1, E5, G2: audio lies within the movie, in the order of G1, with gains within [0, level].
  let previousRank = 0;
  for (const segment of plan.audio) {
    const label = `${segment.kind} ${segment.clipId}`;
    check(AUDIO_KIND_RANK[segment.kind] >= previousRank, `${label} is out of order`);
    previousRank = AUDIO_KIND_RANK[segment.kind];
    check(
      segment.start >= 0 && segment.end > segment.start && segment.end <= plan.duration,
      `${label} [${segment.start}, ${segment.end}) is not within [0, ${plan.duration}]`,
    );
    const { level, ramps } = segment.gain;
    check(Number.isFinite(level) && level >= 0 && level <= 4, `${label} has level ${level}`);
    if (segment.kind === 'video') {
      const layer = layerOf.get(segment.clipId);
      check(
        layer?.kind === 'video' && layer.start === segment.start && layer.end === segment.end,
        `${label} is not the interval of its video layer`,
      );
    }
    const times = [segment.start, segment.start + Math.floor((segment.end - segment.start) / 2)];
    times.push(segment.end - 1, segment.end);
    for (const ramp of ramps) {
      check(
        ramp.length > 0 && ramp.start >= segment.start && ramp.start < plan.duration,
        `${label} has a ramp [${ramp.start}, +${ramp.length}) outside it`,
      );
      times.push(ramp.start, ramp.start + Math.floor(Math.min(ramp.length, plan.duration) / 2));
    }
    for (const time of times) {
      const gain = gainAt(segment.gain, time);
      check(
        Number.isFinite(gain) && gain >= 0 && gain <= level + 1e-9,
        `${label} has gain ${gain} at ${time}`,
      );
    }
  }

  // D2: one missing-asset diagnostic per asset.
  const missing = plan.diagnostics.flatMap((diagnostic) =>
    diagnostic.code === 'missing-asset' ? [diagnostic.assetId] : [],
  );
  check(new Set(missing).size === missing.length, 'an asset is reported missing twice');
  return problems;
}

function labelOf(diagnostic: Diagnostic): string {
  if (diagnostic.code === 'missing-asset') return `missing ${diagnostic.assetId}`;
  if (diagnostic.code === 'unknown-preset') {
    return `unknown ${diagnostic.slot} ${diagnostic.presetId} ${diagnostic.itemId}`;
  }
  return diagnostic.code;
}

const skeleton = fixtureProject('v1-skeleton');
const everyField = fixtureProject('v1-every-field');
const captionTemplate = everyField.captions[0] as Caption;
const narrationTemplate = everyField.narration.clips[0] as NarrationClip;

function photo(id: string, duration: number, transition?: number): PhotoClip {
  return {
    kind: 'photo',
    id: asClipId(id),
    assetId: asAssetId('photo-all'),
    duration,
    rotation: 0,
    effects: [],
    ...(transition === undefined
      ? {}
      : { transitionIn: { id: 'transition.crossfade@1', duration: transition } }),
  };
}

function caption(id: string, anchor: string, offset: number, duration: number): Caption {
  return { ...captionTemplate, id, anchorClipId: asClipId(anchor), offset, duration };
}

function voice(id: string, anchor: string, offset: number, length: number): NarrationClip {
  return {
    ...narrationTemplate,
    id: asClipId(id),
    anchorClipId: asClipId(anchor),
    offset,
    in: 0,
    out: length,
    fadeIn: 0,
    fadeOut: 0,
  };
}

/** A project of photo clips with the given captions and narration, and `everyField`'s music. */
function build(
  sequence: readonly PhotoClip[],
  captions: readonly Caption[] = [],
  narration: readonly NarrationClip[] = [],
): Project {
  return {
    ...everyField,
    sequence,
    captions,
    narration: { ...everyField.narration, clips: narration },
  };
}

function compileWith(options: ContextOptions = {}) {
  const { context, calls } = makeContext(options);
  return { compile: createCompiler(context), calls };
}

describe('createCompiler memoizes by revision identity (E2)', () => {
  it('returns the same plan object for the same revision and mode', () => {
    const { compile } = compileWith();

    const first = compile(skeleton, 'preview');
    const second = compile(skeleton, 'preview');

    expect(second).toBe(first);
  });

  it('does not call the context again for a cached plan', () => {
    const { compile, calls } = compileWith();
    compile(skeleton, 'preview');
    const callsAfterFirst = calls.length;

    compile(skeleton, 'preview');

    expect([callsAfterFirst > 0, calls.length]).toEqual([true, callsAfterFirst]);
  });

  it('keeps one plan per mode: the other mode gives another object, and each mode keeps its own', () => {
    const { compile } = compileWith();

    const preview = compile(skeleton, 'preview');
    const exported = compile(skeleton, 'export');

    expect(exported).not.toBe(preview);
    expect([preview.mode, exported.mode]).toEqual(['preview', 'export']);
    expect(compile(skeleton, 'preview')).toBe(preview);
    expect(compile(skeleton, 'export')).toBe(exported);
  });

  it('gives another compiler its own plan, so a new state of the media is never served an old plan', () => {
    const first = compileWith({ proxied: () => true });
    const second = compileWith();

    const old = first.compile(skeleton, 'preview');
    const fresh = second.compile(skeleton, 'preview');

    expect(fresh).not.toBe(old);
    expect(fresh).not.toEqual(old);
  });

  it('compiles an equal but distinct revision again, to an equal plan', () => {
    const { compile } = compileWith();
    const copy: Project = structuredClone(skeleton);

    const original = compile(skeleton, 'preview');
    const compiled = compile(copy, 'preview');

    expect(compiled).not.toBe(original);
    expect(compiled).toStrictEqual(original);
  });

  it('caches no plan of a compile that threw, and the next compile in another mode works', () => {
    const compile = createCompiler({
      resolveAsset: (asset) => ({ variant: 'proxy', source: `asset:${asset.id}` }),
      isKnownPreset: () => true,
    });

    const run = () => compile(skeleton, 'export');

    expect(run).toThrow(rejectedWith('invalid-argument'));
    expect(run).toThrow(rejectedWith('invalid-argument'));
    expect(compile(skeleton, 'preview').mode).toBe('preview');
  });
});

describe('the context (E3)', () => {
  it('resolves each asset once per compile, and only the assets that a clip, music, or narration uses', () => {
    const { compile, calls } = compileWith();
    const shorter: Project = { ...skeleton, sequence: skeleton.sequence.slice(0, 2) };

    compile(shorter, 'preview');

    expect(calls).toEqual(['preview:photo-1', 'preview:video-1', 'preview:song-1']);
  });

  it('passes the mode to the resolver: a proxy in preview, the original in an export', () => {
    const { compile } = compileWith({ proxied: () => true });

    const variants = MODES.map((mode) =>
      compile(skeleton, mode).visual.flatMap((segment) =>
        'media' in segment.layer ? [segment.layer.media.variant] : [],
      ),
    );

    expect(variants).toEqual([
      ['proxy', 'proxy', 'proxy', 'proxy', 'proxy'],
      ['original', 'original', 'original', 'original', 'original'],
    ]);
  });

  it('uses what the injected resolver returns as the layer’s source', () => {
    const plan = createCompiler({
      resolveAsset: (asset) => ({ variant: 'intermediate', source: `intermediate://${asset.id}` }),
      isKnownPreset: () => true,
    })(skeleton, 'export');

    expect(plan.visual.map((segment) => 'media' in segment.layer && segment.layer.media)).toEqual([
      { variant: 'intermediate', source: 'intermediate://photo-1' },
      { variant: 'intermediate', source: 'intermediate://video-1' },
      { variant: 'intermediate', source: 'intermediate://video-1' },
      { variant: 'intermediate', source: 'intermediate://photo-2' },
      { variant: 'intermediate', source: 'intermediate://photo-2' },
    ]);
  });

  it('throws invalid-argument for a proxy in an export, and lets an error of the context propagate', () => {
    const proxy = createCompiler({
      resolveAsset: () => ({ variant: 'proxy', source: 'x' }),
      isKnownPreset: () => true,
    });
    const failing = createCompiler({
      resolveAsset: () => {
        throw new Error('resolver failed');
      },
      isKnownPreset: () => true,
    });

    expect(() => proxy(skeleton, 'export')).toThrow(rejectedWith('invalid-argument'));
    expect(() => failing(skeleton, 'preview')).toThrow('resolver failed');
  });
});

describe('a deeply frozen input (E1)', () => {
  it.each(FIXTURES.map((fixture) => [fixture.name]))(
    'compiles %s without writing to it',
    (name) => {
      const frozen = deepFreeze(fixtureProject(name));
      const { compile } = compileWith({ missing: (id) => hash(id) % 2 === 0, known: () => false });

      const run = () => MODES.map((mode) => compile(frozen, mode));

      expect(run).not.toThrow();
    },
  );

  it('compiles a project of schema version 2, which is read-only but plays and exports', () => {
    const { compile } = compileWith();

    const plan = compile({ ...skeleton, schemaVersion: 2 }, 'export');

    expect(plan.duration).toBe(13_500_000);
  });
});

describe('plain data (E6)', () => {
  it.each(FIXTURES.flatMap((fixture) => MODES.map((mode) => [fixture.name, mode] as const)))(
    '%s in %s mode passes structuredClone and a JSON round trip unchanged',
    (name, mode) => {
      const { compile } = compileWith({ proxied: () => true, known: (id) => !id.includes('@3') });

      const plan = compile(fixtureProject(name), mode);

      expect(structuredClone(plan)).toStrictEqual(plan);
      expect(JSON.parse(JSON.stringify(plan))).toStrictEqual(plan);
      expect(notPlainData(plan)).toEqual([]);
    },
  );

  it('finds an undefined value, a function, a class instance, and a negative zero in a plan', () => {
    const plan = compileWith().compile(skeleton, 'preview');
    const withUndefined = { ...plan, canvas: { ...plan.canvas, extra: undefined } };
    const withFunction = { ...plan, diagnostics: [() => 0] };
    const withInstance = { ...plan, canvas: new Map() };
    const withNegativeZero = { ...plan, duration: -0 };

    expect([
      notPlainData(withUndefined as unknown as EditPlan),
      notPlainData(withFunction as unknown as EditPlan),
      notPlainData(withInstance as unknown as EditPlan),
      notPlainData(withNegativeZero),
    ]).toEqual([
      ['plan.canvas.extra is undefined'],
      ['plan.diagnostics[0] is function'],
      ['plan.canvas is not a plain object'],
      ['plan.duration is 0'],
    ]);
  });
});

describe('the plan of the frozen fixtures', () => {
  it('describes v1-empty: no segment, duration 0, and the stored canvas', () => {
    const plan = compileWith().compile(fixtureProject('v1-empty'), 'preview');

    expect(plan).toStrictEqual({
      mode: 'preview',
      duration: 0,
      canvas: { aspect: { w: 16, h: 9 }, background: 'black' },
      visual: [],
      audio: [],
      diagnostics: [],
    });
  });

  it('describes v1-skeleton’s segments, layers, and audio exactly', () => {
    const plan = compileWith().compile(skeleton, 'preview');

    expect(plan.duration).toBe(13_500_000);
    expect(
      plan.visual.map((segment) => [
        segment.start,
        segment.end,
        segment.layer.kind,
        segment.layer.clipId,
        segment.transition?.preset.id,
      ]),
    ).toEqual([
      [0, 3 * S, 'photo', 'clip-1', undefined],
      [3 * S, 4 * S, 'video', 'clip-2', 'transition.crossfade@1'],
      [4 * S, 10_500_000, 'video', 'clip-2', undefined],
      [10_500_000, 11 * S, 'photo', 'clip-3', 'transition.crossfade@1'],
      [11 * S, 13_500_000, 'photo', 'clip-3', undefined],
    ]);
    expect(
      plan.audio.map((segment) => [segment.kind, segment.clipId, segment.start, segment.end]),
    ).toEqual([
      ['video', 'clip-2', 3 * S, 11 * S],
      ['music', 'music-clip-1', 0, 13_500_000],
    ]);
    expect(plan.diagnostics).toEqual([]);
  });

  it('describes v1-every-field’s visual segments: transitions, outgoing layers, and captions', () => {
    const plan = compileWith().compile(everyField, 'preview');

    expect(plan.duration).toBe(14_700_000);
    expect(plan.canvas).toEqual({ aspect: { w: 4, h: 3 }, background: 'white' });
    expect(
      plan.visual.map((segment) => [
        segment.start,
        segment.end,
        segment.layer.kind,
        segment.layer.clipId,
        segment.transition?.preset.id,
        segment.transition === undefined
          ? undefined
          : 'clipId' in segment.transition.outgoing
            ? segment.transition.outgoing.clipId
            : segment.transition.outgoing.kind,
        segment.captions.map((layer) => layer.captionId),
      ]),
    ).toEqual([
      [0, 600_000, 'photo', 'clip-photo', 'transition.fade-black@1', 'background', []],
      [600_000, 3_200_000, 'photo', 'clip-photo', undefined, undefined, ['caption-1']],
      [3_200_000, 4 * S, 'video', 'clip-video', 'transition.future.swirl@3', 'clip-photo', []],
      [4 * S, 8_200_000, 'video', 'clip-video', undefined, undefined, ['caption-2']],
      [8_200_000, 11_700_000, 'video', 'clip-silent', undefined, undefined, ['caption-2']],
      [
        11_700_000,
        12_200_000,
        'text',
        'clip-text',
        'transition.crossfade@1',
        'clip-silent',
        ['caption-3'],
      ],
      [12_200_000, 14_700_000, 'text', 'clip-text', undefined, undefined, ['caption-3']],
    ]);
  });

  it('describes v1-every-field’s audio: speed 2 with a shifted pitch, levels, fades, and the narration', () => {
    const plan = compileWith().compile(everyField, 'preview');

    expect(
      plan.audio.map((segment) => [
        segment.kind,
        segment.clipId,
        segment.start,
        segment.end,
        segment.mapping.speed,
        segment.pitch,
        segment.gain.level,
        segment.gain.ramps.length,
      ]),
    ).toEqual([
      ['video', 'clip-video', 3_200_000, 8_200_000, 2, 'shift', 1.5, 3],
      ['music', 'music-clip-a1', 0, 10 * S, 1, 'preserve', 0.8, 2],
      ['music', 'music-clip-a2', 10 * S, 14 * S, 1, 'preserve', 2, 0],
      ['music', 'music-clip-b1', 2 * S, 8 * S, 1, 'preserve', 0.8, 0],
      ['narration', 'narration-1', 4_200_000, 7_200_000, 1, 'preserve', 1.2, 2],
    ]);
    expect(plan.diagnostics).toEqual([]);
  });

  it('describes v1-every-field’s first layer: its fit, orientation, Pan & Zoom, effects, and fades', () => {
    const plan = compileWith().compile(everyField, 'preview');
    const layer = plan.visual[0]?.layer;

    expect(layer?.kind === 'photo' && layer.panZoom?.presetId).toBe('panzoom.pan-left@1');
    expect(layer?.effects.map((effect) => effect.id)).toEqual(['effect.sepia@1', 'effect.blur@2']);
    expect([layer?.entryFade?.id, layer?.exitFade?.id]).toEqual([
      'fade.from-black@1',
      'fade.to-white@1',
    ]);
  });

  it('lists the diagnostics of v1-every-field with every asset missing and every preset unknown in the order of D1', () => {
    const plan = compileWith({ missing: () => true, known: () => false }).compile(
      everyField,
      'export',
    );

    expect(plan.diagnostics.map(labelOf)).toEqual([
      'missing photo-all',
      'unknown transition transition.fade-black@1 clip-photo',
      'unknown pan-zoom panzoom.pan-left@1 clip-photo',
      'unknown effect effect.sepia@1 clip-photo',
      'unknown effect effect.blur@2 clip-photo',
      'unknown clip-fade fade.from-black@1 clip-photo',
      'unknown clip-fade fade.to-white@1 clip-photo',
      'missing video-audio',
      'unknown transition transition.future.swirl@3 clip-video',
      'missing video-silent',
      'unknown effect effect.vignette@1 clip-silent',
      'unknown transition transition.crossfade@1 clip-text',
      'unknown text-entry text.fade-in@1 clip-text',
      'unknown text-exit text.slide-out@1 clip-text',
      'unknown text-entry text.fade-in@1 caption-1',
      'missing audio-song',
      'missing audio-voice',
    ]);
    expect(plan.audio).toEqual([]);
  });
});

describe('problems never stop the compiler (E1, D1 to D5)', () => {
  // The 2 s clip between a 1.5 s and a 1 s transition of specification §1.1.
  const violating = build([photo('a', 3 * S), photo('b', 2 * S, 1_500_000), photo('c', 3 * S, S)]);

  it('lists the notices of E4 before the other diagnostics', () => {
    const { compile } = compileWith({ missing: (id) => id === 'photo-all' });

    const plan = compile(violating, 'preview');

    expect(plan.diagnostics).toEqual([
      {
        code: 'transition-shortened',
        severity: 'info',
        clipId: 'b',
        from: 1_500_000,
        to: 1_140_000,
      },
      { code: 'transition-shortened', severity: 'info', clipId: 'c', from: S, to: 760_000 },
      { code: 'missing-asset', severity: 'warning', assetId: 'photo-all' },
    ]);
  });

  it('shows the clamped timing of a loaded violation and a missing layer with the clip’s timing', () => {
    const { compile } = compileWith({ missing: () => true });

    const plan = compile(violating, 'preview');

    expect(plan.duration).toBe(6_100_000);
    expect(plan.visual.map((segment) => [segment.start, segment.end, segment.layer.kind])).toEqual([
      [0, 1_860_000, 'missing'],
      [1_860_000, 3 * S, 'missing'],
      [3 * S, 3_100_000, 'missing'],
      [3_100_000, 3_860_000, 'missing'],
      [3_860_000, 6_100_000, 'missing'],
    ]);
  });

  it('reports a source range beyond the probed duration and keeps the timing and the mapping as stored', () => {
    const clip = skeleton.sequence[1] as VideoClip;
    const project: Project = {
      ...skeleton,
      sequence: skeleton.sequence.map((item) =>
        item.id === clip.id ? { ...clip, out: 13 * S } : item,
      ),
    };

    const plan = compileWith().compile(project, 'preview');
    const layer = plan.visual[1]?.layer;

    expect(plan.diagnostics).toEqual([
      { code: 'beyond-source', severity: 'warning', clipId: 'clip-2', sourceDuration: 12 * S },
    ]);
    expect(layer?.kind === 'video' && layer.mapping).toEqual({ in: S, out: 13 * S, speed: 1 });
  });

  it('empties the plan with movie-too-long when clamping lengthens the movie beyond Number.MAX_SAFE_INTEGER (D5)', () => {
    const project = build([photo('a', S), photo('b', Number.MAX_SAFE_INTEGER - 99_999, 950_000)]);
    expect(validateProject(project)).toEqual([]);

    const plan = compileWith().compile(project, 'export');

    expect(plan).toStrictEqual({
      mode: 'export',
      duration: 0,
      canvas: project.canvas,
      visual: [],
      audio: [],
      diagnostics: [
        { code: 'transition-shortened', severity: 'info', clipId: 'b', from: 950_000, to: 900_000 },
        { code: 'movie-too-long', severity: 'warning', maximum: Number.MAX_SAFE_INTEGER },
      ],
    });
  });

  it('cuts music, narration, and a caption that end beyond Number.MAX_SAFE_INTEGER at the end of the movie, exactly', () => {
    const maximum = Number.MAX_SAFE_INTEGER;
    const project: Project = {
      ...build(
        [photo('p', maximum)],
        [caption('late', 'p', maximum - 10, maximum)],
        [voice('n', 'p', maximum - 20, 3 * S)],
      ),
      music: [
        {
          id: 'track',
          volume: 1,
          clips: [
            {
              id: asClipId('m'),
              assetId: asAssetId('audio-song'),
              start: maximum - 10,
              in: 0,
              out: maximum,
              fadeIn: 0,
              fadeOut: 0,
              volume: 1,
            },
          ],
        },
      ],
    };
    expect(validateProject(project)).toEqual([]);

    const plan = compileWith().compile(project, 'preview');

    expect(plan.duration).toBe(maximum);
    expect(plan.visual.flatMap((segment) => segment.captions.map((layer) => layer.end))).toEqual([
      maximum,
    ]);
    expect(plan.audio.map((segment) => [segment.clipId, segment.start, segment.end])).toEqual([
      ['m', maximum - 10, maximum],
      ['n', maximum - 20, maximum],
    ]);
    expect(planProblems(project, plan)).toEqual([]);
  });
});

describe('invariants of every fixture, both modes, and three contexts (V1, E5, G2, E6)', () => {
  const contexts: readonly (readonly [string, ContextOptions])[] = [
    ['every asset found', {}],
    ['every asset missing', { missing: () => true }],
    ['every preset unknown', { known: () => false }],
  ];

  it.each(
    FIXTURES.flatMap((fixture) =>
      MODES.flatMap((mode) =>
        contexts.map(([label, options]) => [fixture.name, mode, label, options] as const),
      ),
    ),
  )(
    '%s, %s, %s: the plan tiles the movie, stays within it, is plain data, and is deterministic',
    (name, mode, _label, options) => {
      const project = deepFreeze(fixtureProject(name));
      const { compile, calls } = compileWith(options);

      const plan = compile(project, mode);

      expect(planProblems(project, plan)).toEqual([]);
      expect(notPlainData(plan)).toEqual([]);
      expect(new Set(calls).size).toBe(calls.length);
      expect(compileWith(options).compile(project, mode)).toStrictEqual(plan);
    },
  );
});

describe('the visual timing of a loaded violation equals that of a command’s revision (E4, C6)', () => {
  const rect = { x: 0.1, y: 0.1, width: 0.5, height: 0.5 };
  const panZoom = { presetId: 'panzoom.slow-zoom@1', start: rect, end: { ...rect, x: 0.3 } };

  function timing(plan: EditPlan) {
    const captions = new Map<string, [number, number]>();
    for (const segment of plan.visual) {
      for (const layer of segment.captions) captions.set(layer.captionId, [layer.start, layer.end]);
    }
    return {
      duration: plan.duration,
      segments: plan.visual.map((segment) => [segment.start, segment.end, segment.layer.clipId]),
      captions: [...captions.entries()].sort(([a], [b]) => (a < b ? -1 : 1)),
      audio: plan.audio.map((segment) => [
        segment.kind,
        segment.clipId,
        segment.start,
        segment.end,
      ]),
    };
  }

  it('matches setPanZoom’s revision when the clamp pushes a caption and a narration clip onto the next, with their notices', () => {
    // b starts 1 050 000 µs before, 1 100 000 µs after the clamp (1 950 000 → 1 900 000).
    const project = build(
      [photo('a', 3 * S), photo('b', 2 * S, 1_950_000)],
      [caption('x', 'b', 0, 150_000), caption('y', 'a', 1_200_000, S)],
      [voice('n', 'b', 0, 150_000), voice('m', 'a', 1_200_000, S)],
    );
    expect(validateProject(project)).toEqual([]);
    const { compile } = compileWith();

    const command = setPanZoom(project, { clipId: asClipId('a'), panZoom });
    const loaded = compile(project, 'preview');

    expect(command.ok).toBe(true);
    if (!command.ok) return;
    const returned = compile(command.project, 'preview');
    expect(timing(loaded)).toStrictEqual(timing(returned));
    expect(loaded.diagnostics).toEqual(command.notices);
    expect(returned.diagnostics).toEqual([]);
  });

  it('matches setPanZoom’s revision when the clamp makes a caption and a narration clip start with the next, removing them (ADR-0011)', () => {
    // x and n start 1 050 000 µs before the clamp and 1 100 000 µs after it, where y and m start.
    const project = build(
      [photo('a', 3 * S), photo('b', 2 * S, 1_950_000)],
      [caption('x', 'b', 0, 50_000), caption('y', 'a', 1_100_000, S)],
      [voice('n', 'b', 0, 50_000), voice('m', 'a', 1_100_000, S)],
    );
    expect(validateProject(project)).toEqual([]);
    const { compile } = compileWith();

    const command = setPanZoom(project, { clipId: asClipId('a'), panZoom });
    const loaded = compile(project, 'preview');

    expect(command.ok).toBe(true);
    if (!command.ok) return;
    expect(command.notices).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ code: 'caption-removed', reason: 'same-start' }),
        expect.objectContaining({ code: 'narration-removed', reason: 'same-start' }),
      ]),
    );
    expect(command.project.captions.map((entry) => entry.id)).toEqual(['y']);
    expect(command.project.narration.clips.map((entry) => entry.id)).toEqual(['m']);
    expect(loaded.diagnostics).toEqual(command.notices);
    expect(planProblems(project, loaded)).toEqual([]);
    expect(timing(loaded)).toStrictEqual(timing(compile(command.project, 'preview')));
  });

  it('compiles the revision of setTransition that removed a caption and a narration clip at the same start, and tiles the movie', () => {
    // Lengthening b’s transition to 2 s moves b’s start from 3 s to 1 s, where x and n already start.
    const project = build(
      [photo('a', 3 * S), photo('b', 3 * S)],
      [caption('x', 'a', S, S), caption('y', 'b', 0, S)],
      [voice('n', 'a', S, S), voice('m', 'b', 0, S)],
    );
    expect(validateProject(project)).toEqual([]);
    const { compile } = compileWith();

    const command = setTransition(project, {
      clipId: asClipId('b'),
      transition: { id: 'transition.crossfade@1', duration: 2 * S },
    });

    expect(command.ok).toBe(true);
    if (!command.ok) return;
    expect(command.notices).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ code: 'caption-removed', reason: 'same-start' }),
        expect.objectContaining({ code: 'narration-removed', reason: 'same-start' }),
      ]),
    );
    for (const mode of MODES) {
      const plan = compile(deepFreeze(command.project), mode);
      expect(plan.duration).toBe(4 * S);
      expect(plan.diagnostics).toEqual([]);
      expect(planProblems(command.project, plan)).toEqual([]);
      expect(plan.audio.filter((segment) => segment.kind === 'narration')).toHaveLength(1);
    }
  });

  it('matches on 1500 seeded loaded projects that break the minimum clip duration', () => {
    const rng = seeded(20_261_130);
    const int = (count: number) => Math.floor(rng() * count);
    const { compile } = compileWith();
    let compared = 0;
    let violating = 0;

    for (let round = 0; round < 1500; round += 1) {
      const sequence = Array.from({ length: 2 + int(5) }, (_, index) =>
        photo(`c${index}`, 50_000 + int(4 * S), int(3) === 0 ? undefined : 1 + int(3 * S)),
      );
      const captions = Array.from({ length: int(4) }, (_, index) => {
        const anchor = sequence[int(sequence.length)] as PhotoClip;
        return caption(`k${index}`, anchor.id, int(anchor.duration), 1 + int(3 * S));
      });
      const anchor = sequence[int(sequence.length)] as PhotoClip;
      const narration =
        int(2) === 0 ? [] : [voice('n', anchor.id, int(anchor.duration), 1 + int(3 * S))];
      const project = build(sequence, captions, narration);
      if (validateProject(project).length > 0) continue;

      const command = setPanZoom(project, { clipId: asClipId('c0'), panZoom });
      if (!command.ok || command.project === project) continue;
      const loaded = compile(project, 'preview');
      if (loaded.diagnostics.length > 0) violating += 1;
      compared += 1;

      expect(timing(loaded)).toStrictEqual(timing(compile(command.project, 'preview')));
      expect(loaded.diagnostics).toEqual(command.notices);
    }

    expect(compared).toBeGreaterThan(200);
    expect(violating).toBeGreaterThan(50);
  });
});

describe('a random walk of skeleton commands, compiled after every applied command', () => {
  const photoTemplate = skeleton.assets[asAssetId('photo-1')] as PhotoAsset;
  const videoTemplate = skeleton.assets[asAssetId('video-1')] as VideoAsset;
  const audioTemplate = skeleton.assets[asAssetId('song-1')] as AudioAsset;
  const presets = [
    'transition.crossfade@1',
    'transition.fade-black@1',
    'transition.wipe.bow-tie-horizontal@1',
  ];

  function step(
    rng: () => number,
    project: Project,
    context: CommandContext,
  ): [CommandName, (p: Project) => CommandResult] {
    const int = (count: number) => Math.floor(rng() * count);
    const pick = <T>(items: readonly T[]): T => items[int(items.length)] as T;
    const assets = Object.values(project.assets);
    const photos = assets.filter((asset) => asset.kind === 'photo');
    const videos = assets.filter((asset) => asset.kind === 'video');
    const audios = assets.filter((asset) => asset.kind === 'audio');
    const sequence = project.sequence;
    const musicClips = project.music.flatMap((track) => track.clips);

    const hex = () => Array.from({ length: 64 }, () => '0123456789abcdef'[int(16)]).join('');
    const addSomeAssets = (): [CommandName, (p: Project) => CommandResult] => {
      const template = pick<NewAsset>([
        without(photoTemplate, 'id'),
        without(videoTemplate, 'id'),
        without(audioTemplate, 'id'),
      ]);
      return [
        'add-assets',
        (p) =>
          addAssets(p, [{ ...template, fingerprint: `fp1-${1 + int(1000)}-${hex()}` }], context),
      ];
    };

    switch (int(11)) {
      case 1: {
        const usable = [...photos, ...videos];
        if (usable.length === 0) return addSomeAssets();
        const clips = Array.from({ length: 1 + int(3) }, () => {
          const asset = pick(usable);
          return asset.kind === 'photo'
            ? {
                kind: 'photo' as const,
                assetId: asset.id,
                ...(rng() < 0.5 ? {} : { duration: 50_000 + int(6 * S) }),
              }
            : { kind: 'video' as const, assetId: asset.id };
        });
        const at = int(sequence.length + 1);
        return ['add-clips', (p) => addClips(p, { at, clips }, context)];
      }
      case 2: {
        const clipIds = sequence.filter(() => rng() < 0.3).map((clip) => clip.id);
        return ['remove-clips', (p) => removeClips(p, { clipIds })];
      }
      case 3: {
        const clipIds = sequence
          .filter(() => rng() < 0.4)
          .map((clip) => clip.id)
          .reverse();
        const to = int(sequence.length - clipIds.length + 1);
        return ['reorder-clips', (p) => reorderClips(p, { clipIds, to })];
      }
      case 4: {
        const videosInSequence = sequence.filter(
          (clip): clip is VideoClip => clip.kind === 'video',
        );
        if (videosInSequence.length === 0) return addSomeAssets();
        const clip = pick(videosInSequence);
        const duration = (project.assets[clip.assetId] as VideoAsset).metadata.duration;
        const inPoint = int(duration - 1);
        const out = inPoint + 1 + int(duration - inPoint);
        return ['trim-clip', (p) => trimClip(p, { clipId: clip.id, in: inPoint, out })];
      }
      case 5: {
        const timed = sequence.filter((clip) => clip.kind !== 'video');
        if (timed.length === 0) return addSomeAssets();
        const clipId = pick(timed).id;
        const duration = 50_000 + int(8 * S);
        return ['set-clip-duration', (p) => setClipDuration(p, { clipId, duration })];
      }
      case 6: {
        if (sequence.length === 0) return addSomeAssets();
        const clipId = pick(sequence).id;
        const transition =
          rng() < 0.2
            ? undefined
            : { id: pick(presets), ...(rng() < 0.3 ? {} : { duration: 1 + int(3 * S) }) };
        return ['set-transition', (p) => setTransition(p, { clipId, transition })];
      }
      case 7: {
        const photoClips = sequence.filter((clip) => clip.kind === 'photo');
        if (photoClips.length === 0) return addSomeAssets();
        const clipId = pick(photoClips).id;
        const rect = () => ({
          x: int(60) / 100,
          y: int(60) / 100,
          width: (1 + int(40)) / 100,
          height: (1 + int(40)) / 100,
        });
        const panZoom =
          rng() < 0.2 ? undefined : { presetId: 'panzoom.slow-zoom@1', start: rect(), end: rect() };
        return ['set-pan-zoom', (p) => setPanZoom(p, { clipId, panZoom })];
      }
      case 8: {
        if (audios.length === 0 || project.music.length === 0) return addSomeAssets();
        const asset = pick(audios) as AudioAsset;
        const track = pick(project.music);
        const inPoint = int(asset.metadata.duration - 1);
        const out = inPoint + 1 + int(asset.metadata.duration - inPoint);
        const start = int(60 * S);
        return [
          'add-music-clip',
          (p) =>
            addMusicClip(
              p,
              { trackId: track.id, assetId: asset.id, start, in: inPoint, out },
              context,
            ),
        ];
      }
      case 9: {
        if (musicClips.length === 0) return addSomeAssets();
        const clipId = pick(musicClips).id;
        const start = int(60 * S);
        return ['move-music-clip', (p) => moveMusicClip(p, { clipId, start })];
      }
      case 10: {
        if (musicClips.length === 0) return addSomeAssets();
        const clip = pick(musicClips);
        const duration = (project.assets[clip.assetId] as AudioAsset).metadata.duration;
        const inPoint = int(duration - 1);
        const out = inPoint + 1 + int(duration - inPoint);
        return [
          'trim-music-clip',
          (p) => trimMusicClip(p, { clipId: clip.id as ClipId, in: inPoint, out }),
        ];
      }
      default:
        return addSomeAssets();
    }
  }

  it.each(FIXTURES.map((fixture) => [fixture.name]))(
    'from %s: every plan tiles the movie, stays within it, is plain data, and the first plan returns by identity after undoing everything',
    (name) => {
      const start = deepFreeze(fixtureProject(name));
      const rng = seeded(20_261_130);
      let counter = 0;
      const context: CommandContext = { newId: () => `w-${(counter += 1)}` };
      const { compile } = compileWith({
        missing: (id) => hash(id) % 3 === 0,
        proxied: (id) => hash(id) % 2 === 1,
        known: (id, slot) => hash(`${slot}:${id}`) % 2 === 0,
      });
      const firstPlan = compile(start, 'preview');
      let history = createHistory(start, { limit: 5000 });
      let applied = 0;
      const codes = new Set<string>();
      const failures: string[] = [];

      for (let index = 0; index < 1500; index += 1) {
        const [commandName, command] = step(rng, history.present, context);
        const before = history;
        const update = execute(history, commandName, command);
        history = update.history;
        if (history === before) continue;
        applied += 1;
        const revision = deepFreeze(currentRevision(history));
        for (const mode of MODES) {
          const plan = compile(revision, mode);
          for (const problem of [...planProblems(revision, plan), ...notPlainData(plan)]) {
            failures.push(`step ${index} ${commandName} ${mode}: ${problem}`);
          }
          if (compile(revision, mode) !== plan) failures.push(`step ${index}: not memoized`);
          if (JSON.stringify(JSON.parse(JSON.stringify(plan))) !== JSON.stringify(plan)) {
            failures.push(`step ${index} ${mode}: JSON round trip differs`);
          }
          plan.diagnostics.forEach((diagnostic) => codes.add(diagnostic.code));
        }
      }

      expect(failures.slice(0, 5)).toEqual([]);
      expect(applied).toBeGreaterThan(800);
      expect(codes.has('missing-asset') && codes.has('unknown-preset')).toBe(true);
      while (canUndo(history)) history = undo(history);
      expect(compile(currentRevision(history), 'preview')).toBe(firstPlan);
    },
    60_000,
  );
});
