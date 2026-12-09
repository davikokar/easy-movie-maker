import type { Micros } from '@moviemaker/core';

import { THUMBNAIL_SIDES } from './cache';
import type { ThumbnailSide } from './cache';
import type { JobFailureCode } from './job-failure';
import type { JobPriority } from './scheduler';
import type { PreparedAudioJobInput, PreparedAudioJobOutput } from './prepared-audio-job';
import type { ProbeJobInput, ProbeJobOutput } from './probe-job';
import type { ThumbnailJobInput, ThumbnailJobOutput } from './thumbnail-job';

export interface JobInputs {
  readonly probe: ProbeJobInput;
  readonly thumbnail: ThumbnailJobInput;
  readonly 'prepared-audio': PreparedAudioJobInput;
}

export interface JobOutputs {
  readonly probe: ProbeJobOutput;
  readonly thumbnail: ThumbnailJobOutput;
  readonly 'prepared-audio': PreparedAudioJobOutput;
}

export type JobKind = keyof JobInputs;

export type JobOutcome<K extends JobKind> =
  | { readonly status: 'done'; readonly output: JobOutputs[K] }
  | { readonly status: 'failed'; readonly code: JobFailureCode; readonly message: string }
  | { readonly status: 'cancelled' };

/** Structural, as the engine's: a worker, a worker global scope, or a `MessagePort` fits. */
export interface JobPort {
  postMessage(message: unknown, options?: StructuredSerializeOptions): void;
  /** The client also listens for `error` and `messageerror`, which carry no data it reads. */
  addEventListener(
    type: 'message' | 'error' | 'messageerror',
    listener: (event: { data?: unknown }) => void,
  ): void;
}

export type SubmitMessage = {
  [K in JobKind]: {
    readonly type: 'submit';
    /** Chosen by the client; never reused by one client. */
    readonly id: number;
    readonly kind: K;
    readonly input: JobInputs[K];
    readonly priority: JobPriority;
  };
}[JobKind];

/** Page to worker. Every field is plain data. */
export type JobHostMessage =
  | SubmitMessage
  | { readonly type: 'cancel'; readonly id: number }
  | { readonly type: 'set-priority'; readonly id: number; readonly priority: JobPriority }
  /** Cancels every job at once, the queued ones before any slot frees; the client ignores the answers. */
  | { readonly type: 'dispose' };

/** A `submit` with a usable id and anything else wrong; the worker fails that job as `invalid-input`. */
export interface InvalidSubmit {
  readonly type: 'invalid-submit';
  readonly id: number;
  readonly reason: string;
}

/** Worker to page: at most one of `done`, `failed`, and `cancelled` per id, and no `progress` after it. */
export type JobWorkerMessage =
  | { readonly type: 'progress'; readonly id: number; readonly fraction: number }
  | { readonly type: 'done'; readonly id: number; readonly output: JobOutputs[JobKind] }
  | {
      readonly type: 'failed';
      readonly id: number;
      readonly code: JobFailureCode;
      readonly message: string;
    }
  | { readonly type: 'cancelled'; readonly id: number }
  /** `received` is the message's `type` when it is a string, else its `typeof`, cut to 64 UTF-16 code units. */
  | { readonly type: 'invalid-message'; readonly received: string };

export const JOB_PRIORITIES: readonly JobPriority[] = ['user', 'normal', 'background'];

export const JOB_FAILURE_CODES: readonly JobFailureCode[] = [
  'environment-unsupported',
  'invalid-input',
  'job-timeout',
  'source-unavailable',
  'failed',
  'busy',
  'worker-failed',
  'invalid-message',
];

/** Locations and fingerprints are short; anything longer is not one. */
export const MAX_LOCATION_LENGTH = 4096;
export const MAX_FINGERPRINT_LENGTH = 128;
/** A failure message is cut to this by the worker and refused above twice of it. */
export const MAX_FAILURE_MESSAGE_LENGTH = 512;
const MAX_RECEIVED_LENGTH = 64;

type Fields = Record<string, unknown>;

// A structured clone gives plain objects; a class instance or a null-prototype lookalike is not data.
function isPlain(value: unknown): value is Fields {
  if (typeof value !== 'object' || value === null) return false;
  const prototype: unknown = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

// Own properties only, so nothing is read through the prototype chain.
function own(fields: Fields, key: string): unknown {
  return Object.hasOwn(fields, key) ? fields[key] : undefined;
}

const isId = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;

const isString = (value: unknown, maxLength: number): value is string =>
  typeof value === 'string' && value.length > 0 && value.length <= maxLength;

const isSide = (value: unknown): value is ThumbnailSide =>
  (THUMBNAIL_SIDES as readonly unknown[]).includes(value);

const isPriority = (value: unknown): value is JobPriority =>
  typeof value === 'string' && (JOB_PRIORITIES as readonly string[]).includes(value);

function parseProbeInput(raw: unknown): ProbeJobInput | undefined {
  if (!isPlain(raw)) return undefined;
  const location = own(raw, 'location');
  return isString(location, MAX_LOCATION_LENGTH) ? { location } : undefined;
}

function parseThumbnailInput(raw: unknown): ThumbnailJobInput | undefined {
  if (!isPlain(raw)) return undefined;
  const location = own(raw, 'location');
  const fingerprint = own(raw, 'fingerprint');
  const media = own(raw, 'media');
  const rotation = own(raw, 'rotation');
  const time = own(raw, 'time');
  const side = own(raw, 'side');
  if (!isString(location, MAX_LOCATION_LENGTH)) return undefined;
  if (!isString(fingerprint, MAX_FINGERPRINT_LENGTH)) return undefined;
  if (media !== 'photo' && media !== 'video') return undefined;
  if (rotation !== 0 && rotation !== 90 && rotation !== 180 && rotation !== 270) return undefined;
  if (!isSide(side)) return undefined;
  if (time !== undefined && !isId(time)) return undefined;
  const common: Omit<ThumbnailJobInput, 'time'> = { location, fingerprint, media, rotation, side };
  return time === undefined ? common : { ...common, time: time as Micros };
}

function parsePreparedAudioInput(raw: unknown): PreparedAudioJobInput | undefined {
  if (!isPlain(raw)) return undefined;
  const location = own(raw, 'location');
  const fingerprint = own(raw, 'fingerprint');
  if (!isString(location, MAX_LOCATION_LENGTH)) return undefined;
  if (!isString(fingerprint, MAX_FINGERPRINT_LENGTH)) return undefined;
  return { location, fingerprint };
}

/** `undefined`: not a message of the protocol. Only the fields read here are copied out. */
export function parseJobHostMessage(data: unknown): JobHostMessage | InvalidSubmit | undefined {
  if (!isPlain(data)) return undefined;
  if (own(data, 'type') === 'dispose') return { type: 'dispose' };
  const id = own(data, 'id');
  if (!isId(id)) return undefined;
  switch (own(data, 'type')) {
    case 'submit': {
      const kind = own(data, 'kind');
      const priority = own(data, 'priority');
      if (!isPriority(priority)) return invalidSubmit(id, 'The priority is not a priority');
      if (kind === 'probe') {
        const input = parseProbeInput(own(data, 'input'));
        return input === undefined
          ? invalidSubmit(id, 'The probe input is not a location')
          : { type: 'submit', id, kind, input, priority };
      }
      if (kind === 'thumbnail') {
        const input = parseThumbnailInput(own(data, 'input'));
        return input === undefined
          ? invalidSubmit(id, 'The thumbnail input is malformed')
          : { type: 'submit', id, kind, input, priority };
      }
      if (kind === 'prepared-audio') {
        const input = parsePreparedAudioInput(own(data, 'input'));
        return input === undefined
          ? invalidSubmit(id, 'The prepared-audio input is malformed')
          : { type: 'submit', id, kind, input, priority };
      }
      return invalidSubmit(id, 'The kind is not probe, thumbnail, or prepared-audio');
    }
    case 'cancel':
      return { type: 'cancel', id };
    case 'set-priority': {
      const priority = own(data, 'priority');
      return isPriority(priority) ? { type: 'set-priority', id, priority } : undefined;
    }
    default:
      return undefined;
  }
}

function invalidSubmit(id: number, reason: string): InvalidSubmit {
  return { type: 'invalid-submit', id, reason };
}

function isPreparedAudioOutput(output: Fields): boolean {
  const audio = own(output, 'audio');
  if (audio === 'none') return true;
  const frames = own(output, 'frames');
  return (
    audio === 'prepared' &&
    typeof own(output, 'location') === 'string' &&
    typeof frames === 'number' &&
    Number.isSafeInteger(frames) &&
    frames > 0 &&
    typeof own(output, 'cached') === 'boolean'
  );
}

/** Whether an output has the shape its kind promises; the page checks it before it hands one on. */
export function isJobOutput<K extends JobKind>(kind: K, output: unknown): output is JobOutputs[K] {
  if (!isPlain(output)) return false;
  if (kind === 'probe') return typeof own(output, 'ok') === 'boolean';
  if (kind === 'prepared-audio') return isPreparedAudioOutput(output);
  const width = own(output, 'width');
  const height = own(output, 'height');
  return (
    typeof own(output, 'location') === 'string' &&
    typeof width === 'number' &&
    Number.isSafeInteger(width) &&
    width > 0 &&
    typeof height === 'number' &&
    Number.isSafeInteger(height) &&
    height > 0 &&
    typeof own(output, 'cached') === 'boolean'
  );
}

/** `undefined`: not a message of the protocol. A `done` output is kept as received; see `isJobOutput`. */
export function parseJobWorkerMessage(data: unknown): JobWorkerMessage | undefined {
  if (!isPlain(data)) return undefined;
  const type = own(data, 'type');
  if (type === 'invalid-message') {
    const received = own(data, 'received');
    return typeof received === 'string' && received.length <= MAX_RECEIVED_LENGTH
      ? { type, received }
      : undefined;
  }
  const id = own(data, 'id');
  if (!isId(id)) return undefined;
  switch (type) {
    case 'progress': {
      const fraction = own(data, 'fraction');
      return typeof fraction === 'number' && fraction >= 0 && fraction <= 1
        ? { type, id, fraction }
        : undefined;
    }
    case 'done': {
      const output = own(data, 'output');
      return isPlain(output) ? { type, id, output: output as JobOutputs[JobKind] } : undefined;
    }
    case 'failed': {
      const code = own(data, 'code');
      const message = own(data, 'message');
      const known =
        typeof code === 'string' && (JOB_FAILURE_CODES as readonly string[]).includes(code);
      return known &&
        typeof message === 'string' &&
        message.length <= 2 * MAX_FAILURE_MESSAGE_LENGTH
        ? { type, id, code: code as JobFailureCode, message }
        : undefined;
    }
    case 'cancelled':
      return { type, id };
    default:
      return undefined;
  }
}

/** The job id of a message that has one and is not a progress report, even when the rest of it is not of the protocol. */
export function finalJobIdOf(data: unknown): number | undefined {
  if (!isPlain(data) || own(data, 'type') === 'progress') return undefined;
  const id = own(data, 'id');
  return isId(id) ? id : undefined;
}

/** What an `invalid-message` reports: the message's `type` when it is a string, else its `typeof`. */
export function describeReceived(data: unknown): string {
  if (isPlain(data)) {
    const type = own(data, 'type');
    if (typeof type === 'string') return type.slice(0, MAX_RECEIVED_LENGTH);
  }
  return typeof data;
}
