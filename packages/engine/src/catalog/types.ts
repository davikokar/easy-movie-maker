import type { PresetSlot } from '@moviemaker/core';

/** `mesh` and `particles` come with Phase 8. */
export type PresetKind = 'shader' | 'transform';

/** A share of the base frame, placed by its anchor: 0 left or top, 0.5 centre, 1 right or bottom. */
export interface Framing {
  readonly scale: number;
  readonly anchorX: number;
  readonly anchorY: number;
}

export interface PanZoomFraming {
  readonly start: Framing;
  readonly end: Framing;
}

export interface PresetMetadata {
  /** `family.name@version`; the version is the suffix, there is no separate field. */
  readonly id: string;
  readonly slot: PresetSlot;
  readonly kind: PresetKind;
  /** The specification's family name. */
  readonly family: string;
  /** The specification's preset name. */
  readonly displayName: string;
  /** The pan-zoom slot only. */
  readonly framing?: PanZoomFraming;
}
