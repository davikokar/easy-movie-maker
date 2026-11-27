import type { Micros } from '../timing/index';
import type { AssetId, ClipId } from './ids';
import type { AudioFade, Color, MediaFit, PresetRef, Rect, Rotation } from './project';
import type { TextBlock } from './text';

export interface VisualClipBase {
  readonly id: ClipId;
  /** Overlaps the end of the preceding clip. */
  readonly transitionIn?: PresetRef & { readonly duration: Micros };
  /** Stacked visual effects, applied in order. */
  readonly effects: readonly PresetRef[];
  /** Picture fade presets. */
  readonly entryFade?: PresetRef;
  readonly exitFade?: PresetRef;
}

export interface PhotoClip extends VisualClipBase {
  readonly kind: 'photo';
  readonly assetId: AssetId;
  readonly duration: Micros;
  readonly rotation: Rotation;
  /** Absent: the project default. */
  readonly fit?: MediaFit;
  /** Resolved rectangles. */
  readonly panZoom?: {
    readonly presetId: string;
    readonly start: Rect;
    readonly end: Rect;
  };
}

export interface VideoClip extends VisualClipBase {
  readonly kind: 'video';
  readonly assetId: AssetId;
  /** Source range. */
  readonly in: Micros;
  readonly out: Micros;
  /** Effective duration is `round((out - in) / speed)`. */
  readonly speed: number;
  readonly pitch: 'preserve' | 'shift';
  readonly audioEnabled: boolean;
  /** Embedded audio, 0–2, 1 = unchanged. */
  readonly volume: number;
  /** Embedded audio only. */
  readonly audioFadeIn: AudioFade;
  readonly audioFadeOut: AudioFade;
  readonly rotation: Rotation;
  readonly fit?: MediaFit;
  readonly stabilization?: { readonly enabled: boolean; readonly strength: number };
}

export interface TextClip extends VisualClipBase {
  readonly kind: 'text';
  readonly duration: Micros;
  readonly background: Color;
  readonly text: TextBlock;
}

export type VisualClip = PhotoClip | VideoClip | TextClip;
