import type { Micros } from '../timing/index';
import type { ClipId } from './ids';
import type { Color, PresetRef, Rect } from './project';

export interface TextBlock {
  readonly content: string;
  readonly fontId: string;
  /** Relative to the canvas height. */
  readonly size: number;
  readonly color: Color;
  readonly bold: boolean;
  readonly italic: boolean;
  readonly align: 'left' | 'center' | 'right';
  /** Normalized to the output canvas. */
  readonly box: Rect;
  readonly entry?: PresetRef;
  readonly exit?: PresetRef;
}

export interface Caption {
  readonly id: string;
  /** Timeline start is `start(anchor) + offset` (ADR-0004). */
  readonly anchorClipId: ClipId;
  /** `0 ≤ offset < duration(anchor)`. */
  readonly offset: Micros;
  /** May extend past the anchor clip. */
  readonly duration: Micros;
  readonly text: TextBlock;
}
