import { describe, expect, it } from 'vitest';

import { asAssetId, asClipId } from '../model/index';
import type {
  Caption,
  PhotoClip,
  Project,
  TextClip,
  VideoAsset,
  VideoClip,
  VisualClip,
} from '../model/index';
import { FIXTURES } from '../project-file/fixtures/index';
import { parseProjectFile } from '../project-file/index';
import { buildCaptions, buildClips, checkSourceRange, createCompileState } from './layers';
import { placeMovie } from './placement';
import type { CompileContext, CompileMode, PresetSlot, ResolvedMedia } from './types';

const S = 1_000_000;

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

const everyField = fixtureProject('v1-every-field');

function clipOf<T extends VisualClip>(project: Project, id: string): T {
  const clip = project.sequence.find((candidate) => candidate.id === id);
  if (clip === undefined) throw new Error(`no clip ${id}`);
  return clip as T;
}

interface ContextOptions {
  readonly missing?: readonly string[];
  readonly proxied?: readonly string[];
  readonly known?: (id: string, slot: PresetSlot) => boolean;
}

/** Resolves every asset to `asset:<id>` unless told otherwise, and knows every preset unless told otherwise. */
function contextOf(options: ContextOptions = {}) {
  const resolved: string[] = [];
  const asked: [string, PresetSlot][] = [];
  const context: CompileContext = {
    resolveAsset: (asset): ResolvedMedia | undefined => {
      resolved.push(asset.id);
      if (options.missing?.includes(asset.id)) return undefined;
      return {
        variant: options.proxied?.includes(asset.id) ? 'proxy' : 'original',
        source: `asset:${asset.id}`,
      };
    },
    isKnownPreset: (id, slot) => {
      asked.push([id, slot]);
      return options.known?.(id, slot) ?? true;
    },
  };
  return { context, resolved, asked };
}

function run(project: Project, options: ContextOptions = {}, mode: CompileMode = 'preview') {
  const placed = placeMovie(project);
  if (!placed.ok) throw new Error('the movie is too long to place');
  const { context, resolved, asked } = contextOf(options);
  const state = createCompileState(mode, context, placed.notices);
  const clips = buildClips(state, placed);
  return { placed, state, clips, resolved, asked, layers: clips.map((clip) => clip.layer) };
}

function withClip(project: Project, id: string, patch: Partial<VisualClip>): Project {
  return {
    ...project,
    sequence: project.sequence.map((clip) =>
      clip.id === id ? ({ ...clip, ...patch } as VisualClip) : clip,
    ),
  };
}

function photo(id: string, duration = 4 * S, extra: Partial<PhotoClip> = {}): PhotoClip {
  return {
    kind: 'photo',
    id: asClipId(id),
    assetId: asAssetId('photo-all'),
    duration,
    rotation: 0,
    effects: [],
    ...extra,
  };
}

function sequenceOf(...sequence: readonly VisualClip[]): Project {
  return {
    ...everyField,
    captions: [],
    narration: { ...everyField.narration, clips: [] },
    sequence,
  };
}

describe('clip layers (V2)', () => {
  it('describes a photo clip with its asset, rotation, fit, effects, fades, and Pan & Zoom', () => {
    const { layers } = run(everyField);

    expect(layers[0]).toStrictEqual({
      kind: 'photo',
      clipId: 'clip-photo',
      start: 0,
      end: 4 * S,
      assetId: 'photo-all',
      fingerprint: 'fp1-2345678-a1b2c3d4a1b2c3d4a1b2c3d4a1b2c3d4a1b2c3d4a1b2c3d4a1b2c3d4a1b2c3d4',
      media: { variant: 'original', source: 'asset:photo-all' },
      orientation: 6,
      rotation: 270,
      fit: 'fill',
      effects: [
        { id: 'effect.sepia@1' },
        { id: 'effect.blur@2', params: { animated: false, edges: 'clamp', radius: 4.5 } },
      ],
      entryFade: { id: 'fade.from-black@1' },
      exitFade: { id: 'fade.to-white@1', params: { speed: 2 } },
      panZoom: {
        presetId: 'panzoom.pan-left@1',
        from: { x: 0, y: 0.1, width: 0.8, height: 0.8 },
        to: { x: 0.2, y: 0.1, width: 0.8, height: 0.8 },
      },
    });
  });

  it('describes a video clip with its stored range, speed, and both rotations, over its whole interval', () => {
    const { layers } = run(everyField);

    expect(layers[1]).toStrictEqual({
      kind: 'video',
      clipId: 'clip-video',
      // 3 200 000 to 8 200 000: the 800 000 µs incoming transition is part of the clip.
      start: 3_200_000,
      end: 8_200_000,
      assetId: 'video-audio',
      fingerprint: 'fp1-48230012-c3d4e5f6c3d4e5f6c3d4e5f6c3d4e5f6c3d4e5f6c3d4e5f6c3d4e5f6c3d4e5f6',
      media: { variant: 'original', source: 'asset:video-audio' },
      mapping: { in: 2 * S, out: 12 * S, speed: 2 },
      sourceRotation: 90,
      rotation: 90,
      fit: 'fit',
      effects: [],
    });
  });

  it('describes a text clip with its background and text block', () => {
    const { layers } = run(everyField);

    expect(layers[3]).toStrictEqual({
      kind: 'text',
      clipId: 'clip-text',
      start: 11_700_000,
      end: 14_700_000,
      background: '#1a2b3c',
      text: clipOf<TextClip>(everyField, 'clip-text').text,
      effects: [],
    });
  });

  it('leaves out an entry fade, an exit fade, and Pan & Zoom the clip does not have', () => {
    const { layers } = run(sequenceOf(photo('a')));

    expect(Object.keys(layers[0] ?? {}).sort()).toEqual([
      'assetId',
      'clipId',
      'effects',
      'end',
      'fingerprint',
      'fit',
      'kind',
      'media',
      'orientation',
      'rotation',
      'start',
    ]);
  });

  it('takes a clip’s own fit, and the project’s default when the clip has none', () => {
    const project = {
      ...sequenceOf(photo('a', 4 * S, { fit: 'fit' }), photo('b')),
      defaultFit: 'fill' as const,
    };

    const { layers } = run(project);

    expect(layers.map((layer) => ('fit' in layer ? layer.fit : undefined))).toEqual([
      'fit',
      'fill',
    ]);
  });

  it('carries the video asset’s source rotation apart from the clip’s rotation', () => {
    const project = withClip(everyField, 'clip-silent', { rotation: 180 });

    const { layers } = run(project);

    expect(layers[2]).toMatchObject({ kind: 'video', sourceRotation: 0, rotation: 180 });
  });

  it('keeps a clip’s timing when it is shorter than the margin and had its transition removed', () => {
    const project = sequenceOf(
      photo('a', 3 * S),
      photo('b', 50_000, { transitionIn: { id: 'transition.crossfade@1', duration: 40_000 } }),
    );

    const { layers } = run(project);

    expect(layers.map((layer) => [layer.start, layer.end])).toEqual([
      [0, 3 * S],
      [3 * S, 3 * S + 50_000],
    ]);
  });
});

describe('missing assets (V2, D2)', () => {
  it('makes a missing photo asset a missing layer with the clip’s timing and a diagnostic', () => {
    const { layers, state } = run(everyField, { missing: ['photo-all'] });

    expect(layers[0]).toMatchObject({
      kind: 'missing',
      assetId: 'photo-all',
      start: 0,
      end: 4 * S,
    });
    expect(state.diagnostics).toEqual([
      { code: 'missing-asset', severity: 'warning', assetId: 'photo-all' },
    ]);
  });

  it('makes a missing video asset a missing layer with the clip’s timing', () => {
    const { layers } = run(everyField, { missing: ['video-audio'] });

    expect(layers[1]).toMatchObject({
      kind: 'missing',
      assetId: 'video-audio',
      start: 3_200_000,
      end: 8_200_000,
    });
  });

  it('keeps a missing layer’s effects, fades, and no media', () => {
    const { layers } = run(everyField, { missing: ['photo-all'] });

    expect(layers[0]).toStrictEqual({
      kind: 'missing',
      assetId: 'photo-all',
      clipId: 'clip-photo',
      start: 0,
      end: 4 * S,
      effects: [
        { id: 'effect.sepia@1' },
        { id: 'effect.blur@2', params: { animated: false, edges: 'clamp', radius: 4.5 } },
      ],
      entryFade: { id: 'fade.from-black@1' },
      exitFade: { id: 'fade.to-white@1', params: { speed: 2 } },
    });
  });

  it('needs no asset for a text clip: the resolver is not called', () => {
    const textOnly = sequenceOf(clipOf<TextClip>(everyField, 'clip-text'));

    const { resolved } = run(textOnly);

    expect(resolved).toEqual([]);
  });

  it('calls the resolver once per asset across three clips, and reports a missing one once', () => {
    const project = sequenceOf(photo('a'), photo('b'), photo('c'));

    const { resolved, state } = run(project, { missing: ['photo-all'] });

    expect(resolved).toEqual(['photo-all']);
    expect(state.diagnostics).toEqual([
      { code: 'missing-asset', severity: 'warning', assetId: 'photo-all' },
    ]);
  });

  it('does not resolve an asset that no clip uses', () => {
    const { resolved } = run(sequenceOf(photo('a')));

    expect(resolved).toEqual(['photo-all']);
  });
});

describe('proxies (E3)', () => {
  it('keeps a proxy in a preview', () => {
    const { layers } = run(sequenceOf(photo('a')), { proxied: ['photo-all'] }, 'preview');

    expect(layers[0]).toMatchObject({ media: { variant: 'proxy', source: 'asset:photo-all' } });
  });

  it('throws invalid-argument for a proxy in an export', () => {
    const attempt = () => run(sequenceOf(photo('a')), { proxied: ['photo-all'] }, 'export');

    expect(attempt).toThrow(
      expect.objectContaining({ name: 'ProjectModelError', code: 'invalid-argument' }),
    );
  });

  it('keeps an original in an export', () => {
    const { layers } = run(sequenceOf(photo('a')), {}, 'export');

    expect(layers[0]).toMatchObject({ media: { variant: 'original' } });
  });
});

describe('unknown presets (V5, D3)', () => {
  const unknownAll = { known: () => false };

  it('leaves no transition for an unknown one and reports it with its slot and clip', () => {
    const { clips, state } = run(everyField, { known: (id) => id !== 'transition.fade-black@1' });

    expect(clips[0]?.transition).toBeUndefined();
    expect(state.diagnostics).toEqual([
      {
        code: 'unknown-preset',
        severity: 'warning',
        presetId: 'transition.fade-black@1',
        slot: 'transition',
        itemId: 'clip-photo',
      },
    ]);
  });

  it('keeps a known transition with its params as stored', () => {
    const { clips } = run(everyField);

    expect(clips[1]?.transition).toStrictEqual({
      id: 'transition.future.swirl@3',
      params: { mode: 'double', reverse: true, turns: 2.5 },
    });
  });

  it('keeps a known transition without params as its ID alone, without the duration', () => {
    const { clips } = run(everyField);

    expect(clips[0]?.transition).toStrictEqual({ id: 'transition.fade-black@1' });
  });

  it('leaves a photo still when its Pan & Zoom is unknown', () => {
    const { layers, state } = run(everyField, { known: (id) => id !== 'panzoom.pan-left@1' });

    expect(layers[0]).not.toHaveProperty('panZoom');
    expect(state.diagnostics).toEqual([
      expect.objectContaining({
        presetId: 'panzoom.pan-left@1',
        slot: 'pan-zoom',
        itemId: 'clip-photo',
      }),
    ]);
  });

  it('leaves out an unknown effect and keeps the others in stored order', () => {
    const { layers, state } = run(everyField, { known: (id) => id !== 'effect.sepia@1' });

    expect(layers[0]?.effects).toEqual([
      { id: 'effect.blur@2', params: { animated: false, edges: 'clamp', radius: 4.5 } },
    ]);
    expect(state.diagnostics).toEqual([
      expect.objectContaining({ presetId: 'effect.sepia@1', slot: 'effect', itemId: 'clip-photo' }),
    ]);
  });

  it('leaves out an unknown entry fade and an unknown exit fade, each in the clip-fade slot', () => {
    const { layers, state } = run(everyField, {
      known: (id) => id !== 'fade.from-black@1' && id !== 'fade.to-white@1',
    });

    expect(layers[0]).not.toHaveProperty('entryFade');
    expect(layers[0]).not.toHaveProperty('exitFade');
    expect(state.diagnostics).toEqual([
      expect.objectContaining({ presetId: 'fade.from-black@1', slot: 'clip-fade' }),
      expect.objectContaining({ presetId: 'fade.to-white@1', slot: 'clip-fade' }),
    ]);
  });

  it('leaves out an unknown text entry and exit of a text clip', () => {
    const { layers, state } = run(everyField, { known: (id) => !id.startsWith('text.') });

    const text = clipOf<TextClip>(everyField, 'clip-text').text;
    expect(layers[3]).toMatchObject({
      kind: 'text',
      text: { content: text.content, fontId: text.fontId, size: text.size },
    });
    expect(layers[3]).not.toHaveProperty('text.entry');
    expect(layers[3]).not.toHaveProperty('text.exit');
    expect(state.diagnostics).toEqual([
      expect.objectContaining({
        presetId: 'text.fade-in@1',
        slot: 'text-entry',
        itemId: 'clip-text',
      }),
      expect.objectContaining({
        presetId: 'text.slide-out@1',
        slot: 'text-exit',
        itemId: 'clip-text',
      }),
    ]);
  });

  it('keeps a text block as it is when its presets are known', () => {
    const { layers } = run(everyField);

    expect(layers[3]).toHaveProperty('text', clipOf<TextClip>(everyField, 'clip-text').text);
  });

  it('treats a known ID in the wrong slot as unknown: an effect used as a transition', () => {
    const project = withClip(sequenceOf(photo('a'), photo('b')), 'b', {
      transitionIn: { id: 'effect.sepia@1', duration: S },
    });

    const { clips, state } = run(project, {
      known: (id, slot) => id === 'effect.sepia@1' && slot === 'effect',
    });

    expect(clips[1]?.transition).toBeUndefined();
    expect(state.diagnostics).toEqual([
      expect.objectContaining({ presetId: 'effect.sepia@1', slot: 'transition', itemId: 'b' }),
    ]);
  });

  it('asks the catalog for each reference with its slot', () => {
    const { asked } = run(everyField);

    expect(asked.slice(0, 7)).toEqual([
      ['transition.fade-black@1', 'transition'],
      ['panzoom.pan-left@1', 'pan-zoom'],
      ['effect.sepia@1', 'effect'],
      ['effect.blur@2', 'effect'],
      ['fade.from-black@1', 'clip-fade'],
      ['fade.to-white@1', 'clip-fade'],
      ['transition.future.swirl@3', 'transition'],
    ]);
  });

  it('never throws when nothing is known and every asset is missing, and keeps the timing', () => {
    const { layers } = run(everyField, {
      ...unknownAll,
      missing: ['photo-all', 'video-audio', 'video-silent'],
    });

    expect(layers.map((layer) => [layer.kind, layer.start, layer.end])).toEqual([
      ['missing', 0, 4 * S],
      ['missing', 3_200_000, 8_200_000],
      ['missing', 8_200_000, 12_200_000],
      ['text', 11_700_000, 14_700_000],
    ]);
  });
});

describe('beyond source (D4)', () => {
  const shorterVideo = (duration: number): Project => {
    const asset = everyField.assets[asAssetId('video-audio')] as VideoAsset;
    return {
      ...everyField,
      assets: {
        ...everyField.assets,
        [asAssetId('video-audio')]: { ...asset, metadata: { ...asset.metadata, duration } },
      },
    };
  };

  it('reports a video clip whose out exceeds the probed duration and keeps the timing and mapping', () => {
    const { layers, state } = run(shorterVideo(11 * S));

    expect(state.diagnostics).toEqual([
      { code: 'beyond-source', severity: 'warning', clipId: 'clip-video', sourceDuration: 11 * S },
    ]);
    expect(layers[1]).toMatchObject({
      start: 3_200_000,
      end: 8_200_000,
      mapping: { in: 2 * S, out: 12 * S, speed: 2 },
    });
  });

  it('does not report a clip whose out equals the probed duration', () => {
    const { state } = run(shorterVideo(12 * S));

    expect(state.diagnostics).toEqual([]);
  });

  it('reports it for a video whose file is missing too, after the missing asset', () => {
    const { state } = run(shorterVideo(11 * S), { missing: ['video-audio'] });

    expect(state.diagnostics.map((diagnostic) => diagnostic.code)).toEqual([
      'missing-asset',
      'beyond-source',
    ]);
  });

  it('checkSourceRange reports an out one µs beyond the duration and not one at it', () => {
    const run1 = createCompileState('preview', contextOf().context, []);

    checkSourceRange(run1, asClipId('x'), 5 * S, 5 * S);
    checkSourceRange(run1, asClipId('y'), 5 * S + 1, 5 * S);

    expect(run1.diagnostics).toEqual([
      { code: 'beyond-source', severity: 'warning', clipId: 'y', sourceDuration: 5 * S },
    ]);
  });
});

describe('diagnostic order within a clip (D1)', () => {
  it('lists missing asset, beyond source, transition, Pan & Zoom, effects, entry fade, exit fade', () => {
    const video = {
      ...clipOf<VideoClip>(everyField, 'clip-video'),
      id: asClipId('v'),
      out: 99 * S,
    };
    const rect = { x: 0, y: 0, width: 1, height: 1 };
    const project = sequenceOf(
      video,
      photo('a', 4 * S, {
        transitionIn: { id: 'transition.x@1', duration: S },
        panZoom: { presetId: 'panzoom.x@1', start: rect, end: rect },
        effects: [{ id: 'effect.a@1' }, { id: 'effect.b@1' }],
        entryFade: { id: 'fade.in@1' },
        exitFade: { id: 'fade.out@1' },
      }),
    );

    const { state } = run(project, { known: () => false, missing: ['video-audio'] });

    expect(
      state.diagnostics.map((diagnostic) =>
        diagnostic.code === 'unknown-preset'
          ? `${diagnostic.slot}:${diagnostic.itemId}`
          : diagnostic.code,
      ),
    ).toEqual([
      'missing-asset',
      'beyond-source',
      'transition:v',
      'transition:a',
      'pan-zoom:a',
      'effect:a',
      'effect:a',
      'clip-fade:a',
      'clip-fade:a',
    ]);
  });

  it('starts with the notices of E4', () => {
    const project = sequenceOf(
      photo('a', 3 * S),
      photo('b', 2 * S, { transitionIn: { id: 'transition.crossfade@1', duration: 1_950_000 } }),
    );

    const { state } = run(project);

    expect(state.diagnostics).toEqual([
      {
        code: 'transition-shortened',
        severity: 'info',
        clipId: 'b',
        from: 1_950_000,
        to: 1_900_000,
      },
    ]);
  });
});

describe('caption layers (V3, E5, D3)', () => {
  function withCaptions(...captions: readonly Caption[]): Project {
    return { ...everyField, captions };
  }

  function captionLayers(project: Project, options: ContextOptions = {}) {
    const result = run(project, options);
    const captions = buildCaptions(result.state, result.placed);
    return { ...result, captions };
  }

  it('resolves each caption to its timeline interval, in stored order', () => {
    const { captions } = captionLayers(everyField);

    expect(captions.map((caption) => [caption.captionId, caption.start, caption.end])).toEqual([
      ['caption-1', S, 3 * S],
      ['caption-2', 8_199_999, 9_199_999],
      ['caption-3', 11_700_000, 13_700_000],
    ]);
  });

  it('cuts a caption that runs past the end of the movie at the end of the movie', () => {
    const last = everyField.captions[2] as Caption;
    const project = withCaptions({ ...last, duration: 99 * S });

    const { captions } = captionLayers(project);

    expect(captions[0]?.end).toBe(14_700_000);
  });

  it('cuts a caption of Number.MAX_SAFE_INTEGER µs without forming its end', () => {
    const last = everyField.captions[2] as Caption;
    const project = withCaptions({ ...last, duration: Number.MAX_SAFE_INTEGER });

    const { captions } = captionLayers(project);

    expect(captions[0]?.end).toBe(14_700_000);
  });

  it('leaves out a text entry that is unknown and reports it for the caption, after the clips', () => {
    const { captions, state } = captionLayers(everyField, {
      known: (id) => id !== 'text.fade-in@1',
    });

    // `text.fade-in@1` is also the entry of caption 1 and of the title clip; the clip’s comes first.
    expect(captions[0]?.text).not.toHaveProperty('entry');
    expect(
      state.diagnostics.map((diagnostic) =>
        diagnostic.code === 'unknown-preset' ? diagnostic.itemId : diagnostic.code,
      ),
    ).toEqual(['clip-text', 'caption-1']);
  });

  it('keeps a caption’s known entry as stored', () => {
    const { captions } = captionLayers(everyField);

    expect(captions[0]?.text).toStrictEqual((everyField.captions[0] as Caption).text);
  });

  it('does not change a deeply frozen project', () => {
    const frozen = deepFreeze(fixtureProject('v1-every-field'));

    const { captions, layers } = captionLayers(frozen);

    expect([captions.length, layers.length]).toEqual([3, 4]);
  });

  it('has no caption layer for a project without captions', () => {
    const { captions } = captionLayers(withCaptions());

    expect(captions).toEqual([]);
  });
});
