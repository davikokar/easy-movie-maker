import type { MixFeedIssueCode } from '@moviemaker/audio';
import type { AssetId, EditPlan, Fingerprint } from '@moviemaker/core';
import type { MovieWriterSettings } from '@moviemaker/media';

import type { ExportFailure, ExportFailureCode } from './controller';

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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function isPositiveInteger(value: unknown): value is number {
  return isCount(value) && value > 0;
}

function isStringList(value: unknown): boolean {
  return Array.isArray(value) && value.every((entry) => typeof entry === 'string');
}

// Checks the fields the worker uses: the plan is not looked into, `core` made it.
function isStart(message: Record<string, unknown>): boolean {
  const { plan, movie, accepted } = message;
  if (!isRecord(plan) || !isRecord(movie) || !isRecord(accepted)) return false;
  const video = movie['video'];
  if (!isRecord(video) || !isRecord(video['frameRate'])) return false;
  return (
    isPositiveInteger(video['width']) &&
    isPositiveInteger(video['height']) &&
    isPositiveInteger(video['frameRate']['num']) &&
    isPositiveInteger(video['frameRate']['den']) &&
    isCount(message['frameCount']) &&
    isCount(message['soundFrames']) &&
    isPositiveInteger(message['maxDecoders']) &&
    isStringList(accepted['assetIds']) &&
    isStringList(accepted['fingerprints'])
  );
}

/** The message from the page as the worker may use it, or `undefined` for anything else (WP1). */
export function readHostMessage(data: unknown): ExportHostMessage | undefined {
  if (!isRecord(data)) return undefined;
  switch (data['type']) {
    case 'start':
      return isStart(data) ? (data as unknown as ExportStartMessage) : undefined;
    case 'written':
      return isPositiveInteger(data['id']) && typeof data['ok'] === 'boolean'
        ? { type: 'written', id: data['id'], ok: data['ok'] }
        : undefined;
    case 'stop':
      return { type: 'stop' };
    default:
      return undefined;
  }
}

const FAILURE_CODES: Readonly<Record<ExportFailureCode, true>> = {
  unsupported: true,
  'no-space': true,
  'file-failed': true,
  'sound-not-prepared': true,
  'sound-missing': true,
  'picture-missing': true,
  'preset-failed': true,
  'renderer-unavailable': true,
  'render-failed': true,
  'context-lost': true,
  'encode-failed': true,
  'worker-failed': true,
  stalled: true,
};

function isFailure(value: unknown): boolean {
  if (!isRecord(value)) return false;
  const { code, message, track, assetId, fingerprints, presetId, platform } = value;
  if (typeof code !== 'string' || !Object.hasOwn(FAILURE_CODES, code)) return false;
  return (
    typeof message === 'string' &&
    (track === undefined || track === 'video' || track === 'audio') &&
    (assetId === undefined || typeof assetId === 'string') &&
    (fingerprints === undefined || isStringList(fingerprints)) &&
    (presetId === undefined || typeof presetId === 'string') &&
    (platform === undefined ||
      (isRecord(platform) &&
        typeof platform['code'] === 'string' &&
        typeof platform['message'] === 'string'))
  );
}

function isGap(value: unknown): boolean {
  if (!isRecord(value)) return false;
  if (value['kind'] === 'picture') {
    return (
      typeof value['assetId'] === 'string' &&
      (value['reason'] === 'none' ||
        value['reason'] === 'error' ||
        value['reason'] === 'invalid-frame')
    );
  }
  return (
    value['kind'] === 'sound' &&
    typeof value['fingerprint'] === 'string' &&
    typeof value['code'] === 'string' &&
    typeof value['message'] === 'string'
  );
}

/** WP7: the message from the worker as the page may use it, or `undefined` for anything of the wrong form. */
export function readWorkerMessage(data: unknown): ExportWorkerMessage | undefined {
  if (!isRecord(data)) return undefined;
  switch (data['type']) {
    case 'sound':
    case 'frame':
      return isCount(data['done']) ? { type: data['type'], done: data['done'] } : undefined;
    case 'gap':
      return isGap(data['gap']) ? (data as unknown as ExportWorkerMessage) : undefined;
    case 'finishing':
      return { type: 'finishing' };
    case 'block':
      return isPositiveInteger(data['id']) &&
        isCount(data['position']) &&
        data['bytes'] instanceof ArrayBuffer
        ? { type: 'block', id: data['id'], position: data['position'], bytes: data['bytes'] }
        : undefined;
    case 'finished':
      return isCount(data['bytes']) ? { type: 'finished', bytes: data['bytes'] } : undefined;
    case 'failed':
      return isFailure(data['failure']) ? (data as unknown as ExportWorkerMessage) : undefined;
    case 'stopped':
      return { type: 'stopped' };
    default:
      return undefined;
  }
}
