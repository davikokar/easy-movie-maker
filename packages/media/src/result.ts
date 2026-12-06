import type { AudioAsset, Fingerprint, PhotoAsset, VideoAsset } from '@moviemaker/core';
import type { PlatformFailure } from '@moviemaker/platform';

/** Every expected outcome is a result, never a rejection, as in `platform`. */
export type MediaResult<T> =
  { readonly ok: true; readonly value: T } | { readonly ok: false; readonly failure: MediaFailure };

export type MediaFailureCode =
  /** The caller's signal fired. */
  | 'aborted'
  /** `MediaAccess` answered another failure: see `readFailure`. */
  | 'read-failed'
  /** No reader here knows the file, or it has no track or codec the app can name. */
  | 'unsupported-media'
  /** Recognised, but a header breaks a rule of the format or of the asset schema. */
  | 'invalid-media';

export interface MediaFailure {
  readonly code: MediaFailureCode;
  /** For developers and logs, never UI text. */
  readonly message: string;
  /** Present exactly when `code` is 'read-failed'. */
  readonly readFailure?: PlatformFailure;
}

export type ProbeDiagnosticCode =
  /** A mirrored video is imported with its rotation only. */
  | 'video-flip-dropped'
  /** The pixel aspect ratio is not 1:1; the metadata keeps the coded pixels. */
  | 'video-non-square-pixels'
  /** An audio track whose codec has no name is left out. */
  | 'video-audio-track-ignored'
  /** EXIF is present but its orientation is unreadable or not 1 to 8. */
  | 'photo-orientation-unreadable';

export interface ProbeDiagnostic {
  readonly code: ProbeDiagnosticCode;
  readonly message: string;
}

/** Exactly the probed part of an asset, in `core`'s types. */
export type ProbedMedia =
  | Pick<PhotoAsset, 'kind' | 'metadata'>
  | Pick<VideoAsset, 'kind' | 'metadata'>
  | Pick<AudioAsset, 'kind' | 'metadata'>;

export interface ProbedAsset {
  readonly fingerprint: Fingerprint;
  /** In bytes: `MediaReader.size`. */
  readonly size: number;
  readonly media: ProbedMedia;
  readonly diagnostics: readonly ProbeDiagnostic[];
}

export function mediaOk<T>(value: T): MediaResult<T> {
  return { ok: true, value };
}

export function mediaFailed(
  code: Exclude<MediaFailureCode, 'read-failed'>,
  message: string,
): MediaResult<never> {
  return { ok: false, failure: { code, message } };
}

/** An abort stays an abort; any other `MediaAccess` failure is carried whole. */
export function fromPlatformFailure(failure: PlatformFailure): MediaResult<never> {
  if (failure.code === 'aborted') return mediaFailed('aborted', failure.message);
  return {
    ok: false,
    failure: { code: 'read-failed', message: failure.message, readFailure: failure },
  };
}
