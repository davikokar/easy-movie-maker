import type { FrameRate, Micros } from '../timing/index';
import type { AssetId } from './ids';
import type { Rotation } from './project';

/** `fp1-<size>-<sha256 hex>`: byte length in decimal, then 64 lowercase hex digits (M9). */
export type Fingerprint = string;

export type AssetKind = 'photo' | 'video' | 'audio';

export type AssetPlatform = 'windows' | 'macos' | 'linux' | 'android';

/** Last known location per operating system; opaque strings to `core` (M8). */
export type AssetLocations = Readonly<Partial<Record<AssetPlatform, string>>>;

export interface PhotoMetadata {
  readonly mimeType: string;
  readonly width: number;
  readonly height: number;
  /** EXIF orientation. */
  readonly orientation: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
}

export interface AudioStreamMetadata {
  /** WebCodecs codec string. */
  readonly codec: string;
  readonly sampleRate: number;
  readonly channels: number;
}

export interface VideoMetadata {
  readonly mimeType: string;
  readonly duration: Micros;
  /** Coded pixels, before rotation. */
  readonly width: number;
  readonly height: number;
  readonly rotation: Rotation;
  /** Absent: not constant or unknown. */
  readonly frameRate?: FrameRate;
  /** WebCodecs codec string. */
  readonly videoCodec: string;
  /** Absent: no audio track. */
  readonly audio?: AudioStreamMetadata;
}

export interface AudioMetadata extends AudioStreamMetadata {
  readonly mimeType: string;
  readonly duration: Micros;
}

export interface AssetBase {
  readonly id: AssetId;
  readonly fingerprint: Fingerprint;
  /** Original file name. */
  readonly fileName: string;
  readonly locations: AssetLocations;
}

export interface PhotoAsset extends AssetBase {
  readonly kind: 'photo';
  readonly metadata: PhotoMetadata;
}

export interface VideoAsset extends AssetBase {
  readonly kind: 'video';
  readonly metadata: VideoMetadata;
}

export interface AudioAsset extends AssetBase {
  readonly kind: 'audio';
  readonly metadata: AudioMetadata;
}

export type Asset = PhotoAsset | VideoAsset | AudioAsset;
