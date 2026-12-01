import type { Asset } from './asset';
import type { AssetId } from './ids';
import type { MusicTrack, NarrationTrack } from './audio-clip';
import type { Caption } from './text';
import type { VisualClip } from './visual-clip';

/** `'#rrggbb'`, lowercase sRGB, no alpha (M5). */
export type Color = string;

/** Normalized 0–1, origin top left, y downward (M6). */
export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export type Rotation = 0 | 90 | 180 | 270;

/** `fit`: bars in the project background colour, `fill`: crop to fill. */
export type MediaFit = 'fit' | 'fill';

export type AudioFade = 'none' | 'slow' | 'medium' | 'fast';

/** `id` is a versioned preset ID such as `transition.wipe.bow-tie-horizontal@1` (ADR-0007). */
export interface PresetRef {
  readonly id: string;
  readonly params?: Readonly<Record<string, number | string | boolean>>;
}

export interface Canvas {
  readonly aspect: { readonly w: number; readonly h: number };
  readonly background: 'black' | 'white';
}

/** `amount` is the music level while narration plays, 0–1. */
export interface Ducking {
  readonly enabled: boolean;
  readonly amount: number;
}

export interface Project {
  readonly schemaVersion: number;
  readonly id: string;
  readonly name: string;
  readonly canvas: Canvas;
  /** Initially `'fit'`. */
  readonly defaultFit: MediaFit;
  readonly assets: Readonly<Record<AssetId, Asset>>;
  /** The main visual edit; adjacent clips. */
  readonly sequence: readonly VisualClip[];
  /** Single caption track, no overlaps, soft-anchored to clips. */
  readonly captions: readonly Caption[];
  /** At least one track (M10). */
  readonly music: readonly MusicTrack[];
  readonly narration: NarrationTrack;
  readonly ducking: Ducking;
}
