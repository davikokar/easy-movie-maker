import { findAsset, invalidArgument, without } from '../commands/guards';
import type {
  Asset,
  ClipId,
  PhotoClip,
  PresetRef,
  TextBlock,
  TextClip,
  VideoClip,
  VisualClip,
} from '../model/index';
import type { Micros } from '../timing/index';
import { cutEnd } from './placement';
import type { Placed } from './placement';
import type {
  CaptionLayer,
  ClipLayer,
  CompileContext,
  CompileMode,
  Diagnostic,
  LayerBase,
  PanZoomLayer,
  PresetSlot,
  ResolvedMedia,
} from './types';

/** What the builders of one compile share: the resolver calls (E3) and the diagnostics in the order of D1. */
export interface CompileState {
  readonly context: CompileContext;
  readonly diagnostics: Diagnostic[];
  /** Resolves an asset once per compile; reports `missing-asset` at its first use (D2). */
  readonly mediaOf: (asset: Asset) => ResolvedMedia | undefined;
}

/** `notices` are the first diagnostics (D1). */
export function createCompileState(
  mode: CompileMode,
  context: CompileContext,
  notices: readonly Diagnostic[],
): CompileState {
  const diagnostics: Diagnostic[] = [...notices];
  const resolved = new Map<string, ResolvedMedia | undefined>();
  const mediaOf = (asset: Asset): ResolvedMedia | undefined => {
    if (resolved.has(asset.id)) return resolved.get(asset.id);
    const media = context.resolveAsset(asset, mode);
    if (mode === 'export' && media?.variant === 'proxy') {
      invalidArgument(`asset "${asset.id}" resolved to a proxy in an export`);
    }
    resolved.set(asset.id, media);
    if (media === undefined) {
      diagnostics.push({ code: 'missing-asset', severity: 'warning', assetId: asset.id });
    }
    return media;
  };
  return { context, diagnostics, mediaOf };
}

/** D4: the timing and the mapping stay as stored. */
export function checkSourceRange(
  state: CompileState,
  clipId: ClipId,
  out: Micros,
  sourceDuration: Micros,
): void {
  if (out > sourceDuration) {
    state.diagnostics.push({ code: 'beyond-source', severity: 'warning', clipId, sourceDuration });
  }
}

/** V5, D3: a reference the catalog does not know for its slot is reported and left out. */
function knownPreset(
  state: CompileState,
  ref: PresetRef | undefined,
  slot: PresetSlot,
  itemId: string,
): PresetRef | undefined {
  if (ref === undefined) return undefined;
  if (state.context.isKnownPreset(ref.id, slot)) return ref;
  state.diagnostics.push({
    code: 'unknown-preset',
    severity: 'warning',
    presetId: ref.id,
    slot,
    itemId,
  });
  return undefined;
}

/** A text block without the entry and exit presets that are unknown; the block itself when both are kept. */
function knownText(state: CompileState, text: TextBlock, itemId: string): TextBlock {
  const entry = knownPreset(state, text.entry, 'text-entry', itemId);
  const exit = knownPreset(state, text.exit, 'text-exit', itemId);
  if (entry === text.entry && exit === text.exit) return text;
  return {
    ...without(without(text, 'entry'), 'exit'),
    ...(entry === undefined ? {} : { entry }),
    ...(exit === undefined ? {} : { exit }),
  };
}

interface ClipPresets {
  readonly transition: PresetRef | undefined;
  readonly panZoom: PanZoomLayer | undefined;
  readonly effects: readonly PresetRef[];
  readonly entryFade: PresetRef | undefined;
  readonly exitFade: PresetRef | undefined;
}

/** The known presets of a clip, checked in the order of D1: transition, Pan & Zoom, effects, entry fade, exit fade. */
function presetsOf(state: CompileState, clip: VisualClip): ClipPresets {
  const incoming = knownPreset(state, clip.transitionIn, 'transition', clip.id);
  // The plan's transition preset is the reference alone; the duration is the segment's.
  const transition =
    incoming === undefined
      ? undefined
      : { id: incoming.id, ...(incoming.params === undefined ? {} : { params: incoming.params }) };
  let panZoom: PanZoomLayer | undefined;
  if (clip.kind === 'photo' && clip.panZoom !== undefined) {
    const known = knownPreset(state, { id: clip.panZoom.presetId }, 'pan-zoom', clip.id);
    if (known !== undefined) {
      panZoom = { presetId: clip.panZoom.presetId, from: clip.panZoom.start, to: clip.panZoom.end };
    }
  }
  const effects = clip.effects.filter(
    (effect) => knownPreset(state, effect, 'effect', clip.id) !== undefined,
  );
  const entryFade = knownPreset(state, clip.entryFade, 'clip-fade', clip.id);
  const exitFade = knownPreset(state, clip.exitFade, 'clip-fade', clip.id);
  return { transition, panZoom, effects, entryFade, exitFade };
}

function baseOf(clip: VisualClip, start: Micros, end: Micros, presets: ClipPresets): LayerBase {
  return {
    clipId: clip.id,
    start,
    end,
    effects: presets.effects,
    ...(presets.entryFade === undefined ? {} : { entryFade: presets.entryFade }),
    ...(presets.exitFade === undefined ? {} : { exitFade: presets.exitFade }),
  };
}

/** A clip's layer, and its incoming transition when the preset is known (V5). */
export interface BuiltClip {
  readonly layer: ClipLayer;
  readonly transition: PresetRef | undefined;
}

function buildPhoto(
  state: CompileState,
  clip: PhotoClip,
  start: Micros,
  end: Micros,
  placed: Placed,
): BuiltClip {
  const asset = findAsset(placed.project, clip.assetId, 'photo');
  const media = state.mediaOf(asset);
  const presets = presetsOf(state, clip);
  const base = baseOf(clip, start, end, presets);
  if (media === undefined) {
    return {
      layer: { ...base, kind: 'missing', assetId: clip.assetId },
      transition: presets.transition,
    };
  }
  return {
    layer: {
      ...base,
      kind: 'photo',
      assetId: clip.assetId,
      fingerprint: asset.fingerprint,
      media,
      orientation: asset.metadata.orientation,
      rotation: clip.rotation,
      fit: clip.fit ?? placed.project.defaultFit,
      ...(presets.panZoom === undefined ? {} : { panZoom: presets.panZoom }),
    },
    transition: presets.transition,
  };
}

function buildVideo(
  state: CompileState,
  clip: VideoClip,
  start: Micros,
  end: Micros,
  placed: Placed,
): BuiltClip {
  const asset = findAsset(placed.project, clip.assetId, 'video');
  const media = state.mediaOf(asset);
  checkSourceRange(state, clip.id, clip.out, asset.metadata.duration);
  const presets = presetsOf(state, clip);
  const base = baseOf(clip, start, end, presets);
  if (media === undefined) {
    return {
      layer: { ...base, kind: 'missing', assetId: clip.assetId },
      transition: presets.transition,
    };
  }
  return {
    layer: {
      ...base,
      kind: 'video',
      assetId: clip.assetId,
      fingerprint: asset.fingerprint,
      media,
      mapping: { in: clip.in, out: clip.out, speed: clip.speed },
      sourceRotation: asset.metadata.rotation,
      rotation: clip.rotation,
      fit: clip.fit ?? placed.project.defaultFit,
    },
    transition: presets.transition,
  };
}

function buildText(state: CompileState, clip: TextClip, start: Micros, end: Micros): BuiltClip {
  const presets = presetsOf(state, clip);
  const base = baseOf(clip, start, end, presets);
  return {
    layer: {
      ...base,
      kind: 'text',
      background: clip.background,
      text: knownText(state, clip.text, clip.id),
    },
    transition: presets.transition,
  };
}

/** V2, V4, V5, D2 to D4: one built clip per clip of the placed sequence, its diagnostics added in the order of D1. */
export function buildClips(state: CompileState, placed: Placed): readonly BuiltClip[] {
  return placed.project.sequence.map((clip, index) => {
    const start = placed.clipStarts[index] ?? 0;
    const end = start + (placed.durations[index] ?? 0);
    if (clip.kind === 'photo') return buildPhoto(state, clip, start, end, placed);
    if (clip.kind === 'video') return buildVideo(state, clip, start, end, placed);
    return buildText(state, clip, start, end);
  });
}

/** V3, E5, D3: every caption with its resolved interval cut at the end of the movie, in stored order. */
export function buildCaptions(state: CompileState, placed: Placed): readonly CaptionLayer[] {
  return placed.project.captions.map((caption, index) => {
    const start = placed.captionStarts[index] ?? 0;
    return {
      captionId: caption.id,
      start,
      end: cutEnd(start, caption.duration, placed.movieDuration),
      text: knownText(state, caption.text, caption.id),
    };
  });
}
