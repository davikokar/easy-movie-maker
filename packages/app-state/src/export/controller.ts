import type { AssetId, Diagnostic as PlanDiagnostic, Fingerprint } from '@moviemaker/core';
import type { PlatformFailure } from '@moviemaker/platform';

/** What the movie would lack. Codes and values only. */
export type ExportProblem =
  | Extract<PlanDiagnostic, { code: 'missing-asset' | 'unknown-preset' | 'beyond-source' }>
  | {
      readonly code: 'unreadable-asset';
      readonly severity: 'warning';
      readonly assetId: AssetId;
      readonly fingerprint: Fingerprint;
      /** `failed`: the probe failed, as for a deleted file; `changed`: another file is there now. */
      readonly reason: 'failed' | 'changed';
      readonly message: string;
    };

export type ExportFailureCode =
  | 'unsupported' // no encoder for the settings; normally found before the file is opened
  | 'no-space' // the disk is full
  | 'file-failed' // any other failure of the sink or its writer
  | 'sound-not-prepared' // a prepared-audio job failed, or its sound could not be opened (Q5.96)
  | 'sound-missing' // the mix lacked a sound that had been prepared (Q5.97)
  | 'picture-missing' // a photo or a video frame could not be drawn (Q5.98)
  | 'preset-failed' // a preset could not be drawn (Q5.98)
  | 'renderer-unavailable' // no WebGL2, or the size is beyond the graphics card's
  | 'render-failed'
  | 'context-lost' // Q5.99
  | 'encode-failed'
  | 'worker-failed' // it did not start, died, or sent what is not of the protocol
  | 'stalled'; // the watchdog (Q5.112)

export interface ExportFailure {
  readonly code: ExportFailureCode;
  /** For logs, never UI text. */
  readonly message: string;
  /** `unsupported`: which encoder. */
  readonly track?: 'video' | 'audio';
  /** `picture-missing`. */
  readonly assetId?: AssetId;
  /** `sound-not-prepared` and `sound-missing`: every sound known to have failed. */
  readonly fingerprints?: readonly Fingerprint[];
  /** `preset-failed`. */
  readonly presetId?: string;
  /** `no-space` and `file-failed`. */
  readonly platform?: PlatformFailure;
}
