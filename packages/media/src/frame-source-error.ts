import type { PlatformFailure } from '@moviemaker/platform';

import { FrameRequestError } from './frame-request-error';
import type { MediaFailure } from './result';

export type FrameSourceDiagnosticCode =
  /** `MediaAccess` answered not-found or permission-denied. */
  | 'source-missing'
  /** The size differs from the fingerprint's, or `MediaAccess` answered changed. */
  | 'source-changed'
  /** Any other read failure. */
  | 'source-unreadable'
  /** Not a JPEG, PNG, or container with a video track; a read above the cap. */
  | 'unsupported-media'
  | 'invalid-media'
  /** No WebCodecs, or `VideoDecoder.isConfigSupported` says no. */
  | 'video-codec-unsupported'
  /** Above `photoMaxBytes` or `photoMaxPixels`. */
  | 'photo-too-large'
  /** The decoded size disagrees with the header's orientation. */
  | 'photo-orientation-mismatch'
  | 'decode-failed'
  | 'decode-timeout';

/** The outcomes that resolve `undefined`; every other code rejects. */
const NO_FRAME_CODES: ReadonlySet<FrameSourceDiagnosticCode> = new Set([
  'source-missing',
  'source-changed',
  'unsupported-media',
  'video-codec-unsupported',
  'photo-too-large',
  'photo-orientation-mismatch',
]);

export function resolvesWithoutFrame(code: FrameSourceDiagnosticCode): boolean {
  return NO_FRAME_CODES.has(code);
}

/** A request that failed for a reason the engine reports; `code` says which. */
export class FrameSourceError extends Error {
  readonly code: FrameSourceDiagnosticCode;

  constructor(code: FrameSourceDiagnosticCode, message: string) {
    super(message);
    this.name = 'FrameSourceError';
    this.code = code;
  }
}

function abortedError(message: string): FrameRequestError {
  return new FrameRequestError('aborted', message);
}

/** An abort stays an abort; the rest of `MediaAccess`'s failures sort into three codes. */
export function errorFromPlatformFailure(failure: PlatformFailure): Error {
  switch (failure.code) {
    case 'aborted':
      return abortedError(failure.message);
    case 'not-found':
    case 'permission-denied':
      return new FrameSourceError('source-missing', failure.message);
    case 'changed':
      return new FrameSourceError('source-changed', failure.message);
    default:
      return new FrameSourceError('source-unreadable', `${failure.code}: ${failure.message}`);
  }
}

type KnownFailure = Omit<MediaFailure, 'code'> & {
  readonly code: MediaFailure['code'] | 'photo-too-large' | 'photo-orientation-mismatch';
};

/** `invalidCode` is what an unreadable or broken file means where the failure arose. */
export function errorFromMediaFailure(
  failure: KnownFailure,
  invalidCode: 'invalid-media' | 'decode-failed',
): Error {
  switch (failure.code) {
    case 'aborted':
      return abortedError(failure.message);
    case 'read-failed':
      return failure.readFailure
        ? errorFromPlatformFailure(failure.readFailure)
        : new FrameSourceError('source-unreadable', failure.message);
    case 'invalid-media':
      return new FrameSourceError(invalidCode, failure.message);
    default:
      return new FrameSourceError(failure.code, failure.message);
  }
}
