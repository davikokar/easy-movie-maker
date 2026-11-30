import type { Notice } from '../commands/index';
import type {
  Asset,
  AssetId,
  Canvas,
  ClipId,
  Color,
  Fingerprint,
  MediaFit,
  PhotoMetadata,
  PresetRef,
  Project,
  Rect,
  Rotation,
  TextBlock,
} from '../model/index';
import type { Micros, SourceTimeMapping } from '../timing/index';

export type CompileMode = 'preview' | 'export';

export type MediaVariant = 'original' | 'proxy' | 'intermediate';

export interface ResolvedMedia {
  readonly variant: MediaVariant;
  /** Opaque to `core`: what the frame source understands, such as a URL. */
  readonly source: string;
}

export type PresetSlot =
  'transition' | 'pan-zoom' | 'effect' | 'clip-fade' | 'text-entry' | 'text-exit';

export interface CompileContext {
  /** `undefined`: the file is missing. */
  readonly resolveAsset: (asset: Asset, mode: CompileMode) => ResolvedMedia | undefined;
  /** The engine's catalog, wired by `app-state`. */
  readonly isKnownPreset: (id: string, slot: PresetSlot) => boolean;
}

export type Compile = (revision: Project, mode: CompileMode) => EditPlan;

export interface EditPlan {
  readonly mode: CompileMode;
  /** The movie duration. */
  readonly duration: Micros;
  /** Aspect and background, as stored. */
  readonly canvas: Canvas;
  /** In time order, covering `[0, duration)`. */
  readonly visual: readonly VisualSegment[];
  readonly audio: readonly AudioSegment[];
  readonly diagnostics: readonly Diagnostic[];
}

export interface VisualSegment {
  readonly start: Micros;
  /** `[start, end)`, `end > start`. */
  readonly end: Micros;
  /** The clip shown; in a transition segment, the incoming one. */
  readonly layer: ClipLayer;
  /** Only in a transition segment. */
  readonly transition?: TransitionLayer;
  /** Every caption that meets `[start, end)`, by start. */
  readonly captions: readonly CaptionLayer[];
}

export interface TransitionLayer {
  readonly preset: PresetRef;
  /** The whole transition, for its progress. */
  readonly start: Micros;
  readonly end: Micros;
  readonly outgoing: ClipLayer | { readonly kind: 'background' };
}

export interface LayerBase {
  readonly clipId: ClipId;
  readonly start: Micros;
  /** The clip's whole interval, both overlaps included. */
  readonly end: Micros;
  /** Known presets only, in stored order. */
  readonly effects: readonly PresetRef[];
  readonly entryFade?: PresetRef;
  readonly exitFade?: PresetRef;
}

export interface PhotoLayer extends LayerBase {
  readonly kind: 'photo';
  readonly assetId: AssetId;
  readonly fingerprint: Fingerprint;
  readonly media: ResolvedMedia;
  readonly orientation: PhotoMetadata['orientation'];
  readonly rotation: Rotation;
  readonly fit: MediaFit;
  readonly panZoom?: PanZoomLayer;
}

/** Keyframes at the layer's start and end. */
export interface PanZoomLayer {
  readonly presetId: string;
  readonly from: Rect;
  readonly to: Rect;
}

export interface VideoLayer extends LayerBase {
  readonly kind: 'video';
  readonly assetId: AssetId;
  readonly fingerprint: Fingerprint;
  readonly media: ResolvedMedia;
  /** For `toSourceTime(mapping, start, t)`. */
  readonly mapping: SourceTimeMapping;
  readonly sourceRotation: Rotation;
  readonly rotation: Rotation;
  readonly fit: MediaFit;
}

export interface TextLayer extends LayerBase {
  readonly kind: 'text';
  readonly background: Color;
  readonly text: TextBlock;
}

/** Drawn as the project background. */
export interface MissingLayer extends LayerBase {
  readonly kind: 'missing';
  readonly assetId: AssetId;
}

export type ClipLayer = PhotoLayer | VideoLayer | TextLayer | MissingLayer;

export interface CaptionLayer {
  readonly captionId: string;
  readonly start: Micros;
  readonly end: Micros;
  readonly text: TextBlock;
}

export type AudioSourceKind = 'video' | 'music' | 'narration';

export interface AudioSegment {
  readonly kind: AudioSourceKind;
  readonly clipId: ClipId;
  readonly assetId: AssetId;
  readonly fingerprint: Fingerprint;
  readonly start: Micros;
  /** `[start, end)` on the timeline, cut at the movie duration. */
  readonly end: Micros;
  /** Stored `in`, `out`, and speed (1 for music and narration). */
  readonly mapping: SourceTimeMapping;
  /** `'preserve'` for music and narration. */
  readonly pitch: 'preserve' | 'shift';
  readonly gain: GainEnvelope;
}

export interface GainEnvelope {
  readonly level: number;
  readonly ramps: readonly GainRamp[];
}

export interface GainRamp {
  readonly start: Micros;
  /** `> 0`; no end, which may lie beyond `Number.MAX_SAFE_INTEGER`. */
  readonly length: Micros;
  readonly direction: 'in' | 'out';
  readonly shape: RampShape;
}

export type RampShape = 'linear' | 'equal-power';

/** An automatic adjustment (E4), or a problem that never stops preview. `core` formats no UI text. */
export type Diagnostic =
  | Notice
  | { readonly code: 'missing-asset'; readonly severity: 'warning'; readonly assetId: AssetId }
  | {
      readonly code: 'unknown-preset';
      readonly severity: 'warning';
      readonly presetId: string;
      readonly slot: PresetSlot;
      readonly itemId: string;
    }
  | {
      readonly code: 'beyond-source';
      readonly severity: 'warning';
      readonly clipId: ClipId;
      readonly sourceDuration: Micros;
    }
  | { readonly code: 'movie-too-long'; readonly severity: 'warning'; readonly maximum: Micros };

export type DiagnosticCode = Diagnostic['code'];
