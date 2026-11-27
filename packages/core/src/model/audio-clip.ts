import type { Micros } from '../timing/index';
import type { AssetId, ClipId } from './ids';

export interface AudioClipBase {
  readonly id: ClipId;
  readonly assetId: AssetId;
  /** Source range. */
  readonly in: Micros;
  readonly out: Micros;
  readonly fadeIn: Micros;
  readonly fadeOut: Micros;
  /** 0–2, 1 = unchanged. */
  readonly volume: number;
}

export interface MusicClip extends AudioClipBase {
  /** Timeline time; music keeps absolute times (ADR-0004). */
  readonly start: Micros;
}

export interface NarrationClip extends AudioClipBase {
  /** Timeline start is `start(anchor) + offset` (ADR-0004). */
  readonly anchorClipId: ClipId;
  /** `0 ≤ offset < duration(anchor)`. */
  readonly offset: Micros;
}

/** Clips on one track never overlap. */
export interface MusicTrack {
  readonly id: string;
  readonly volume: number;
  readonly clips: readonly MusicClip[];
}

/** Clips never overlap. */
export interface NarrationTrack {
  readonly volume: number;
  readonly clips: readonly NarrationClip[];
}
