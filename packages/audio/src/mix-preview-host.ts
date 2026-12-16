import type { Fingerprint } from '@moviemaker/core';

import type { MixFeedIssue } from './mix-feed';
import { MIX_PROCESSOR_NAME } from './mix-processor';
import type {
  MixFeederToHost,
  MixHostToFeeder,
  MixHostToProcessor,
  MixPreviewAnchor,
  MixProcessorOptions,
  MixProcessorStats,
  MixProcessorToHost,
  MixTransport,
} from './mix-protocol';
import { createMixRingBuffer } from './mix-ring';
import type { MixRingOptions } from './mix-ring';
import type { MixPlan } from './mixer';
import { MIX_SAMPLE_RATE } from './prepared-audio';

export type MixPreviewFailureCode =
  'unsupported' | 'module-failed' | 'processor-failed' | 'feeder-failed';

export interface MixPreviewFailure {
  readonly code: MixPreviewFailureCode;
  /** For logs, never UI text. */
  readonly message: string;
}

export type MixPreviewResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly failure: MixPreviewFailure };

export interface MixPreviewStats {
  readonly transport: MixTransport;
  readonly playing: boolean;
  /** False from a seek until the feeder has written the frames from it. */
  readonly primed: boolean;
  /** The next output frame the processor mixes. */
  readonly position: number;
  /** The output frame mixed first after the last seek or play, and the context frame it was mixed at; null before. */
  readonly anchor: { readonly position: number; readonly contextFrame: number } | null;
  /** Since the last seek: render quanta mixed, and source frames the ring did not hold. */
  readonly quantaMixed: number;
  readonly framesMissing: number;
  /** Anchors taken because the context clock jumped, since the last seek. */
  readonly anchorJumps: number;
  /** The feed's issues, each once until `reopen`. */
  readonly issues: readonly MixFeedIssue[];
  /** Runs not written because every lane was in use. */
  readonly lanesExhausted: number;
  readonly failure: MixPreviewFailure | null;
}

export interface MixPreviewHost {
  readonly transport: MixTransport;
  /** Sends the plan to the processor and the feeder; call it once per edit, with the compiler's plan, which is one object per edit. */
  setPlan(plan: MixPlan): void;
  /** Resumes the context if suspended (call it from a user gesture) and plays from the processor's position. */
  play(): Promise<MixPreviewResult<void>>;
  pause(): void;
  /** Flushes the ring and resumes at output frame `frame` once the feeder has refilled it. */
  seek(frame: number): void;
  /** The current epoch's anchors in the order taken, its 'start' anchor first: at most 16 (the first and the 15 latest); empty from `seek` until the processor mixes. The same array is returned until it changes. */
  anchors(): readonly MixPreviewAnchor[];
  /** Forgets a failed fingerprint, so the feeder opens it again. */
  reopen(fingerprint: Fingerprint): void;
  stats(): Promise<MixPreviewStats>;
  /** Idempotent; disconnects the node and stops the feeder; leaves the context to the app. */
  close(): void;
}

export interface MixPreviewHostOptions {
  /** Created by the app with `{ sampleRate: MIX_SAMPLE_RATE }`. */
  readonly context: AudioContext;
  /** The app's worklet module, which registers `MIX_PROCESSOR_NAME`. */
  readonly workletUrl: string | URL;
  /** The feeding worker, running `startMixFeeder`. */
  readonly feeder: Pick<Worker, 'postMessage' | 'addEventListener' | 'removeEventListener'>;
  /** Default: `chooseMixTransport(globalThis)`. */
  readonly transport?: MixTransport;
  /** Frames kept written ahead of the play position: an integer in [9 600, 480 000]; default 48 000 (1 s). */
  readonly readAhead?: number;
  /** Runs of source frames held at once: an integer in [1, 32]; default 8. */
  readonly lanes?: number;
}

/** What the host needs of an AudioWorkletNode. */
export interface MixHostNode {
  readonly port: MessagePort;
  connect(destination: AudioNode): unknown;
  disconnect(): void;
  addEventListener(type: 'processorerror', listener: (event: Event) => void): void;
  removeEventListener(type: 'processorerror', listener: (event: Event) => void): void;
}

export interface MixHostNodeOptions {
  readonly numberOfInputs: number;
  readonly numberOfOutputs: number;
  readonly outputChannelCount: number[];
  readonly processorOptions: MixProcessorOptions;
}

export interface MixHostChannel {
  readonly port1: MessagePort;
  readonly port2: MessagePort;
}

/** Test hooks of `createMixPreviewHostWith`; `createMixPreviewHost` uses the defaults. */
export interface MixPreviewHostInternals {
  /** What `chooseMixTransport` asks; default `globalThis`. */
  readonly scope?: { readonly crossOriginIsolated?: boolean };
  /** Default: `new AudioWorkletNode`. */
  readonly createNode?: (context: AudioContext, options: MixHostNodeOptions) => MixHostNode;
  /** Default: `new MessageChannel`. */
  readonly createChannel?: () => MixHostChannel;
  /** Calls `run` after `ms` unless the returned function is called first; default `setTimeout`. */
  readonly wait?: (ms: number, run: () => void) => () => void;
}

/** 'shared' when `scope` is cross-origin isolated and has SharedArrayBuffer, else 'port'. */
export function chooseMixTransport(scope: {
  readonly crossOriginIsolated?: boolean;
}): MixTransport {
  return scope.crossOriginIsolated === true && typeof SharedArrayBuffer === 'function'
    ? 'shared'
    : 'port';
}

export const MIX_HOST_DEFAULT_READ_AHEAD = 48_000;
export const MIX_HOST_MIN_READ_AHEAD = 9_600;
export const MIX_HOST_MAX_READ_AHEAD = 480_000;
export const MIX_HOST_DEFAULT_LANES = 8;
export const MIX_HOST_MAX_LANES = 32;
/** How long `play` waits for a resumed context to run. */
export const MIX_HOST_RESUME_TIMEOUT_MS = 1_000;
/** The anchors `anchors()` keeps: the first and the latest 15. */
export const MIX_HOST_MAX_ANCHORS = 16;

const NO_ANCHORS: readonly MixPreviewAnchor[] = Object.freeze([]);

export function createMixPreviewHost(
  options: MixPreviewHostOptions,
): Promise<MixPreviewResult<MixPreviewHost>> {
  return createMixPreviewHostWith(options, {});
}

function refused(
  code: MixPreviewFailureCode,
  message: string,
): { ok: false; failure: MixPreviewFailure } {
  return { ok: false, failure: { code, message } };
}

function errorText(error: unknown): string {
  return error instanceof Error ? `${error.name}: ${error.message}` : String(error);
}

function defaultCreateNode(context: AudioContext, options: MixHostNodeOptions): MixHostNode {
  return new AudioWorkletNode(context, MIX_PROCESSOR_NAME, options);
}

function defaultCreateChannel(): MixHostChannel {
  return new MessageChannel();
}

function defaultWait(ms: number, run: () => void): () => void {
  const id = setTimeout(run, ms);
  return () => clearTimeout(id);
}

export async function createMixPreviewHostWith(
  options: MixPreviewHostOptions,
  internals: MixPreviewHostInternals,
): Promise<MixPreviewResult<MixPreviewHost>> {
  const { context, feeder } = options;
  const scope = internals.scope ?? globalThis;
  const createNode = internals.createNode ?? defaultCreateNode;
  const createChannel = internals.createChannel ?? defaultCreateChannel;
  const wait = internals.wait ?? defaultWait;

  const available = chooseMixTransport(scope);
  const transport = options.transport ?? available;
  const readAhead = options.readAhead ?? MIX_HOST_DEFAULT_READ_AHEAD;
  const lanes = options.lanes ?? MIX_HOST_DEFAULT_LANES;

  const worklet: AudioWorklet | undefined = context.audioWorklet;
  if (worklet === undefined) {
    return refused('unsupported', 'the audio context has no audioWorklet (an insecure page?)');
  }
  if (context.sampleRate !== MIX_SAMPLE_RATE) {
    return refused(
      'unsupported',
      `the mix runs at ${MIX_SAMPLE_RATE} Hz, the audio context at ${context.sampleRate} Hz`,
    );
  }
  if (transport !== 'shared' && transport !== 'port') {
    return refused('unsupported', `transport must be 'shared' or 'port', got ${String(transport)}`);
  }
  if (transport === 'shared' && available !== 'shared') {
    return refused(
      'unsupported',
      "the 'shared' transport needs a cross-origin isolated page with SharedArrayBuffer",
    );
  }
  if (
    !Number.isInteger(readAhead) ||
    readAhead < MIX_HOST_MIN_READ_AHEAD ||
    readAhead > MIX_HOST_MAX_READ_AHEAD
  ) {
    return refused(
      'unsupported',
      `readAhead must be an integer in [${MIX_HOST_MIN_READ_AHEAD}, ${MIX_HOST_MAX_READ_AHEAD}], got ${readAhead}`,
    );
  }
  if (!Number.isInteger(lanes) || lanes < 1 || lanes > MIX_HOST_MAX_LANES) {
    return refused(
      'unsupported',
      `lanes must be an integer in [1, ${MIX_HOST_MAX_LANES}], got ${lanes}`,
    );
  }

  try {
    await worklet.addModule(options.workletUrl);
  } catch (error) {
    return refused('module-failed', `the worklet module did not load: ${errorText(error)}`);
  }

  const ring: MixRingOptions = { readAhead, lanes };
  let node: MixHostNode;
  try {
    node = createNode(context, {
      numberOfInputs: 0,
      numberOfOutputs: 1,
      outputChannelCount: [2],
      processorOptions: { transport, ring },
    });
  } catch (error) {
    return refused(
      'module-failed',
      `the worklet module did not register ${MIX_PROCESSOR_NAME}: ${errorText(error)}`,
    );
  }

  let closed = false;
  let epoch = 0;
  let anchors: readonly MixPreviewAnchor[] = NO_ANCHORS;
  let failure: MixPreviewFailure | null = null;
  let processorFailure: MixPreviewFailure | null = null;
  let processorGone = false;
  let lastStats: MixProcessorStats | null = null;
  let issues: MixFeedIssue[] = [];
  let lanesExhausted = 0;
  let statsId = 0;
  const waiting = new Map<number, () => void>();

  function fail(code: MixPreviewFailureCode, message: string): void {
    const reported = { code, message };
    failure ??= reported;
    if (code === 'processor-failed') processorFailure ??= reported;
  }

  function snapshot(): MixPreviewStats {
    const last = lastStats;
    return {
      transport,
      playing: !closed && !processorGone && last !== null && last.playing,
      primed: last !== null && last.primed,
      position: last === null ? 0 : last.position,
      anchor: last === null ? null : last.anchor,
      quantaMixed: last === null ? 0 : last.quantaMixed,
      framesMissing: last === null ? 0 : last.framesMissing,
      anchorJumps: last === null ? 0 : last.anchorJumps,
      issues: [...issues],
      lanesExhausted,
      failure,
    };
  }

  function takeAnchor(anchor: MixPreviewAnchor): void {
    if (anchor.epoch < epoch) return;
    if (anchor.epoch > epoch) {
      // The processor's own rollover started a new epoch.
      epoch = anchor.epoch;
      anchors = Object.freeze([anchor]);
      return;
    }
    const kept =
      anchors.length < MIX_HOST_MAX_ANCHORS
        ? anchors
        : [anchors[0]!, ...anchors.slice(anchors.length - (MIX_HOST_MAX_ANCHORS - 2))];
    anchors = Object.freeze([...kept, anchor]);
  }

  function answerWaiting(): void {
    for (const answer of [...waiting.values()]) answer();
    waiting.clear();
  }

  function toProcessor(message: MixHostToProcessor, transfer: Transferable[] = []): void {
    node.port.postMessage(message, { transfer });
  }

  function toFeeder(message: MixHostToFeeder, transfer: Transferable[] = []): void {
    feeder.postMessage(message, { transfer });
  }

  function onProcessorMessage(event: MessageEvent<unknown>): void {
    const message = event.data as MixProcessorToHost | null;
    if (typeof message !== 'object' || message === null) return;
    if (message.type === 'stats') {
      lastStats = message.stats;
      const answer = waiting.get(message.id);
      waiting.delete(message.id);
      answer?.();
    } else if (message.type === 'failed') {
      fail('processor-failed', message.message);
    } else if (message.type === 'anchor') {
      takeAnchor(message.anchor);
    }
  }

  function onProcessorError(): void {
    processorGone = true;
    fail('processor-failed', 'the processor threw while rendering');
    answerWaiting();
  }

  function onFeederMessage(event: MessageEvent<unknown>): void {
    const message = event.data as MixFeederToHost | null;
    if (typeof message !== 'object' || message === null) return;
    if (message.type === 'issues') {
      issues = [...issues, ...message.issues];
    } else if (message.type === 'lanes') {
      lanesExhausted = message.exhausted;
    } else if (message.type === 'failed') {
      fail('feeder-failed', message.message);
    }
  }

  function onFeederError(event: ErrorEvent): void {
    fail('feeder-failed', event.message || 'the feeding worker raised an error');
  }

  const reports = createChannel();
  const hostEnd = reports.port2;

  function release(): void {
    node.disconnect();
    node.removeEventListener('processorerror', onProcessorError);
    node.port.onmessage = null;
    feeder.removeEventListener('error', onFeederError);
    hostEnd.onmessage = null;
    hostEnd.close();
    answerWaiting();
  }

  function close(): void {
    if (closed) return;
    closed = true;
    toProcessor({ type: 'close' });
    toFeeder({ type: 'close' });
    release();
  }

  node.addEventListener('processorerror', onProcessorError);
  node.port.onmessage = onProcessorMessage;
  hostEnd.onmessage = onFeederMessage;
  feeder.addEventListener('error', onFeederError);

  const shared = transport === 'shared';
  const buffer = shared ? (createMixRingBuffer(ring, true) as SharedArrayBuffer) : undefined;
  const link = createChannel();

  try {
    node.connect(context.destination);
    toProcessor(
      { type: 'connect', port: link.port1, ...(buffer === undefined ? {} : { buffer }) },
      [link.port1],
    );
  } catch (error) {
    closed = true;
    release();
    return refused('processor-failed', `the processor could not be connected: ${errorText(error)}`);
  }
  try {
    toFeeder(
      {
        type: 'connect',
        port: link.port2,
        host: reports.port1,
        transport,
        ring,
        ...(buffer === undefined ? {} : { buffer }),
      },
      [link.port2, reports.port1],
    );
  } catch (error) {
    closed = true;
    toProcessor({ type: 'close' });
    release();
    return refused('feeder-failed', `the feeder could not be connected: ${errorText(error)}`);
  }

  function seek(frame: number): void {
    if (!Number.isSafeInteger(frame) || frame < 0) {
      throw new RangeError(`seek frame must be a non-negative safe integer, got ${frame}`);
    }
    if (closed) return;
    epoch += 1;
    anchors = NO_ANCHORS;
    toProcessor({ type: 'seek', epoch, frame });
  }

  function resumeContext(): Promise<MixPreviewResult<void>> {
    return new Promise((resolve) => {
      let finished = false;
      let cancel: (() => void) | null = null;
      const finish = (result: MixPreviewResult<void>): void => {
        if (finished) return;
        finished = true;
        cancel?.();
        resolve(result);
      };
      cancel = wait(MIX_HOST_RESUME_TIMEOUT_MS, () =>
        finish(
          refused(
            'unsupported',
            `the audio context is not running ${MIX_HOST_RESUME_TIMEOUT_MS} ms after resume() (autoplay blocked?)`,
          ),
        ),
      );
      try {
        context.resume().then(
          () =>
            finish(
              context.state === 'running'
                ? { ok: true, value: undefined }
                : refused('unsupported', `the audio context is ${context.state} after resume()`),
            ),
          (error: unknown) =>
            finish(refused('unsupported', `the audio context did not resume: ${errorText(error)}`)),
        );
      } catch (error) {
        finish(refused('unsupported', `the audio context did not resume: ${errorText(error)}`));
      }
    });
  }

  async function play(): Promise<MixPreviewResult<void>> {
    if (closed) return refused('unsupported', 'the preview host is closed');
    if (processorFailure !== null) return { ok: false, failure: processorFailure };
    if (context.state !== 'running') {
      const resumed = await resumeContext();
      if (!resumed.ok) return resumed;
      if (closed) return refused('unsupported', 'the preview host was closed while resuming');
    }
    toProcessor({ type: 'play' });
    return { ok: true, value: undefined };
  }

  function stats(): Promise<MixPreviewStats> {
    if (closed || processorGone) return Promise.resolve(snapshot());
    statsId += 1;
    const id = statsId;
    return new Promise((resolve) => {
      waiting.set(id, () => resolve(snapshot()));
      toProcessor({ type: 'stats', id });
    });
  }

  const host: MixPreviewHost = {
    transport,
    setPlan(plan) {
      if (closed) return;
      toProcessor({ type: 'plan', plan });
      toFeeder({ type: 'plan', plan });
    },
    play,
    pause() {
      if (closed) return;
      toProcessor({ type: 'pause' });
    },
    seek,
    anchors: () => anchors,
    reopen(fingerprint) {
      if (closed) return;
      issues = issues.filter((issue) => issue.fingerprint !== fingerprint);
      toFeeder({ type: 'reopen', fingerprint });
    },
    stats,
    close,
  };

  // The processor reads nothing before its first seek, so the host starts the first epoch itself.
  seek(0);
  return { ok: true, value: host };
}
