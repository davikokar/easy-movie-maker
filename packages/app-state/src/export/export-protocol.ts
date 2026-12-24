import type { MixFeedIssueCode } from '@moviemaker/audio';
import type { AssetId, EditPlan, Fingerprint } from '@moviemaker/core';
import type { MovieWriterSettings } from '@moviemaker/media';

import type { ExportFailure } from './controller';

/** The page's handle on the export worker; a `Worker` fits. */
export interface ExportWorker {
  postMessage(message: unknown, options?: StructuredSerializeOptions): void;
  addEventListener(
    type: 'message' | 'error' | 'messageerror',
    listener: (event: { data?: unknown }) => void,
  ): void;
  terminate(): void;
}

/** The first message, sent once. */
export interface ExportStartMessage {
  readonly type: 'start';
  /** Compiled in mode `'export'`; the worker keeps this one object for the whole export. */
  readonly plan: EditPlan;
  /** Without `audio` when the plan has no sound. */
  readonly movie: MovieWriterSettings;
  readonly frameCount: number;
  /** Output frames of sound at 48 kHz; 0 without a sound track. */
  readonly soundFrames: number;
  /** From the encoder check's `MediaCapabilities.maxDecoders`. */
  readonly maxDecoders: number;
  /** What the user accepted to be missing; anything else missing fails the export. */
  readonly accepted: {
    readonly assetIds: readonly AssetId[];
    readonly fingerprints: readonly Fingerprint[];
  };
}

// ===== page to worker =====
export type ExportHostMessage =
  | ExportStartMessage
  /** The answer to `block` `id`. `ok: false`: the file refused it; the worker cleans up and stops. */
  | { readonly type: 'written'; readonly id: number; readonly ok: boolean }
  /** Clean up and stop, at any time; repeating it changes nothing. */
  | { readonly type: 'stop' };

export type ExportGap =
  | {
      readonly kind: 'picture';
      readonly assetId: AssetId;
      readonly reason: 'none' | 'error' | 'invalid-frame';
    }
  | {
      readonly kind: 'sound';
      readonly fingerprint: Fingerprint;
      readonly code: MixFeedIssueCode;
      readonly message: string;
    };

// ===== worker to page =====
export type ExportWorkerMessage =
  /** A step's sound is mixed, and the encoder has accepted it; `done` counts output frames of sound. */
  | { readonly type: 'sound'; readonly done: number }
  /** The encoder accepted a frame; `done` counts them. */
  | { readonly type: 'frame'; readonly done: number }
  /** The first time an accepted gap is met. */
  | { readonly type: 'gap'; readonly gap: ExportGap }
  /** Every frame is in; the encoders are being emptied and the index written. */
  | { readonly type: 'finishing' }
  /** One block of the file, at most 1 MiB. The next is sent only after its `written`. */
  | {
      readonly type: 'block';
      /** From 1, by 1. */
      readonly id: number;
      readonly position: number;
      readonly bytes: ArrayBuffer; // transferred
    }
  // The worker's last message is exactly one of these three; it has freed everything before it.
  /** Every block was answered `written` with `ok: true`. `bytes` is the file's size. */
  | { readonly type: 'finished'; readonly bytes: number }
  | { readonly type: 'failed'; readonly failure: ExportFailure }
  | { readonly type: 'stopped' };
