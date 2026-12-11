import type { MixPlan } from './mixer';
import type { MixRingBlock, MixRingOptions } from './mix-ring';

// The messages of the preview host's parts, shared by the processor, the feeder, and the host.
// The host talks to the processor on the node's port; the processor and the feeder talk on a
// MessageChannel the host connects them with. A message is a plain object with a `type`.

/** How the feeding worker's frames reach the processor (architecture §10.4). */
export type MixTransport = 'shared' | 'port';

/** What the host passes the node as `processorOptions`. */
export interface MixProcessorOptions {
  readonly transport: MixTransport;
  readonly ring: MixRingOptions;
}

// ---- host to processor ----

/** `port` reaches the feeder; `buffer` is the ring's SharedArrayBuffer, with the 'shared' transport only. */
export interface MixConnectMessage {
  readonly type: 'connect';
  readonly port: MessagePort;
  readonly buffer?: SharedArrayBuffer;
}
/** `plan` is one object per edit; the processor keeps it until the next `plan` message. */
export interface MixPlanMessage {
  readonly type: 'plan';
  readonly plan: MixPlan;
}
/** The processor uses `epoch` when it is above its own and its own plus one otherwise, and reports the one it used in `flushed`. */
export interface MixSeekMessage {
  readonly type: 'seek';
  readonly epoch: number;
  readonly frame: number;
}
export interface MixPlayMessage {
  readonly type: 'play';
}
export interface MixPauseMessage {
  readonly type: 'pause';
}
export interface MixStatsRequest {
  readonly type: 'stats';
  readonly id: number;
}
export interface MixCloseMessage {
  readonly type: 'close';
}
export type MixHostToProcessor =
  | MixConnectMessage
  | MixPlanMessage
  | MixSeekMessage
  | MixPlayMessage
  | MixPauseMessage
  | MixStatsRequest
  | MixCloseMessage;

// ---- processor to host ----

export interface MixProcessorStats {
  readonly transport: MixTransport;
  readonly playing: boolean;
  readonly primed: boolean;
  /** 0 before the first seek. */
  readonly epoch: number;
  /** The next output frame the processor mixes. */
  readonly position: number;
  /** The output frame mixed first after the last seek or play, and the context frame it was mixed at; null before. */
  readonly anchor: { readonly position: number; readonly contextFrame: number } | null;
  /** Since the last seek. */
  readonly quantaMixed: number;
  readonly framesMissing: number;
}
export interface MixStatsReply {
  readonly type: 'stats';
  readonly id: number;
  readonly stats: MixProcessorStats;
}
export interface MixProcessorFailed {
  readonly type: 'failed';
  readonly message: string;
}
export type MixProcessorToHost = MixStatsReply | MixProcessorFailed;

// ---- processor to feeder ----

/** The ring is flushed: the processor now reads `epoch`, from output frame `frame`. */
export interface MixFlushedMessage {
  readonly type: 'flushed';
  readonly epoch: number;
  readonly frame: number;
}
/** With 'port' only, every 8 render quanta mixed: frames played since the epoch began. */
export interface MixPositionMessage {
  readonly type: 'position';
  readonly epoch: number;
  readonly played: number;
}
/** With 'port' only: a `frames` message's buffer, transferred back for reuse. */
export interface MixReturnedMessage {
  readonly type: 'returned';
  readonly buffer: ArrayBuffer;
}
export type MixProcessorToFeeder = MixFlushedMessage | MixPositionMessage | MixReturnedMessage;

// ---- feeder to processor ----

/** With 'port' only: `samples` (interleaved, its buffer transferred) holds `block.frames` frames of the block. */
export interface MixFramesMessage {
  readonly type: 'frames';
  readonly block: MixRingBlock;
  readonly samples: Float32Array;
}
/** With 'port' only: the frames from the epoch's start are written. */
export interface MixPrimedMessage {
  readonly type: 'primed';
  readonly epoch: number;
}
export type MixFeederToProcessor = MixFramesMessage | MixPrimedMessage;

/** The render quanta between two `position` messages. */
export const MIX_POSITION_QUANTA = 8;
