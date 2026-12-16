import { MIX_POSITION_QUANTA } from './mix-protocol';
import type {
  MixFeederToProcessor,
  MixFramesMessage,
  MixHostToProcessor,
  MixProcessorOptions,
  MixSeekMessage,
  MixTransport,
} from './mix-protocol';
import {
  MIX_RING_MAX_FRAMES,
  createMixRingBuffer,
  createMixRingReader,
  createMixRingWriter,
  mixRingLayout,
} from './mix-ring';
import type { MixRingReader, MixRingWriter } from './mix-ring';
import { createAudioMixerWith } from './mixer';
import type { MixPlan, MixerAllocator } from './mixer';
import { MIX_SAMPLE_RATE } from './prepared-audio';

/** The name the app's worklet module registers the processor under. */
export const MIX_PROCESSOR_NAME = 'moviemaker-mix';

/** What the processor reads of the AudioWorkletGlobalScope. */
export interface MixWorkletScope {
  readonly sampleRate: number;
  readonly currentFrame: number;
}

/** What the processor needs of AudioWorkletProcessor. */
export interface MixProcessorBase {
  readonly port: MessagePort;
}

export interface MixProcessor extends MixProcessorBase {
  process(inputs: Float32Array[][], outputs: Float32Array[][]): boolean;
}

/** Test hooks of `defineMixProcessorWith`; `defineMixProcessor` uses the defaults. */
export interface MixProcessorInternals {
  /** Where the mixer's buffers and the processor's scratch come from. */
  readonly allocator?: MixerAllocator;
  /** Frames of play from one seek after which the processor starts a new epoch at its position; default 2^30. */
  readonly rolloverFrames?: number;
}

const CHANNELS = 2;
const QUANTUM_FRAMES = 128;
const DEFAULT_ROLLOVER_FRAMES = 2 ** 30;

const defaultAllocator: MixerAllocator = {
  float32: (length) => new Float32Array(length),
  float64: (length) => new Float64Array(length),
};

/** The preview processor over the worklet scope's AudioWorkletProcessor; it evaluates no worklet global itself. */
export function defineMixProcessor(
  base: new (options?: unknown) => MixProcessorBase,
  scope: MixWorkletScope,
): new (options?: { readonly processorOptions?: unknown }) => MixProcessor {
  return defineMixProcessorWith(base, scope, {});
}

export function defineMixProcessorWith(
  base: new (options?: unknown) => MixProcessorBase,
  scope: MixWorkletScope,
  internals: MixProcessorInternals,
): new (options?: { readonly processorOptions?: unknown }) => MixProcessor {
  return class MixProcessorImpl extends base implements MixProcessor {
    readonly machine: ProcessorMachine;

    constructor(options?: { readonly processorOptions?: unknown }) {
      super(options);
      this.machine = createProcessorMachine(this.port, options?.processorOptions, scope, internals);
    }

    process(_inputs: Float32Array[][], outputs: Float32Array[][]): boolean {
      return this.machine.process(outputs);
    }
  };
}

interface ProcessorMachine {
  process(outputs: Float32Array[][]): boolean;
}

function readOptions(raw: unknown): MixProcessorOptions {
  if (typeof raw !== 'object' || raw === null) throw new TypeError('processorOptions is missing');
  const { transport, ring } = raw as Partial<MixProcessorOptions>;
  if (transport !== 'shared' && transport !== 'port') {
    throw new TypeError(`transport must be 'shared' or 'port', got ${String(transport)}`);
  }
  if (typeof ring !== 'object' || ring === null)
    throw new TypeError('the ring options are missing');
  mixRingLayout(ring);
  return { transport, ring };
}

function errorText(error: unknown): string {
  return error instanceof Error ? `${error.name}: ${error.message}` : String(error);
}

function createProcessorMachine(
  hostPort: MessagePort,
  rawOptions: unknown,
  scope: MixWorkletScope,
  internals: MixProcessorInternals,
): ProcessorMachine {
  const allocator = internals.allocator ?? defaultAllocator;
  const rolloverFrames = internals.rolloverFrames ?? DEFAULT_ROLLOVER_FRAMES;
  const mixer = createAudioMixerWith(allocator);
  let scratch = allocator.float32(QUANTUM_FRAMES * CHANNELS);

  let transport: MixTransport = 'shared';
  let ringOptions: MixProcessorOptions['ring'] | null = null;
  let feeder: MessagePort | null = null;
  let reader: MixRingReader | null = null;
  let privateRing: MixRingWriter | null = null;
  let plan: MixPlan | null = null;
  let playing = false;
  let failed = false;
  let closed = false;

  // Output frames: the epoch's first frame and the next one to mix.
  let epoch = 0;
  let epochStart = 0;
  let position = 0;
  let quantaMixed = 0;
  let anchorPending = false;
  let anchorSet = false;
  let anchorPosition = 0;
  let anchorContextFrame = 0;
  let anchorJumps = 0;
  // The context frame after the previous mixed call's frames.
  let mixedEndFrame = 0;

  function fail(message: string): void {
    if (failed) return;
    failed = true;
    playing = false;
    hostPort.postMessage({ type: 'failed', message });
  }

  function startEpoch(next: number, frame: number): void {
    epoch = next;
    epochStart = frame;
    position = frame;
    quantaMixed = 0;
    anchorPending = true;
    anchorSet = false;
    anchorJumps = 0;
    if (reader !== null) reader.seek(next, frame);
    if (feeder !== null) feeder.postMessage({ type: 'flushed', epoch: next, frame });
  }

  function postAnchor(reason: 'start' | 'jump'): void {
    hostPort.postMessage({
      type: 'anchor',
      anchor: { epoch, position, contextFrame: scope.currentFrame, reason },
    });
  }

  function handleSeek(message: MixSeekMessage): void {
    const { epoch: requested, frame } = message;
    if (!Number.isSafeInteger(frame) || frame < 0) {
      throw new RangeError(`seek frame must be a non-negative safe integer, got ${frame}`);
    }
    if (!Number.isInteger(requested) || requested < 0) {
      throw new RangeError(`seek epoch must be a non-negative integer, got ${requested}`);
    }
    const next = Math.max(requested, epoch + 1);
    if (next > MIX_RING_MAX_FRAMES) throw new RangeError(`epoch ${next} is past the last epoch`);
    startEpoch(next, frame);
  }

  function handleConnect(port: MessagePort, shared: SharedArrayBuffer | undefined): void {
    if (feeder !== null || ringOptions === null) return;
    let buffer: ArrayBuffer | SharedArrayBuffer;
    if (transport === 'shared') {
      if (shared === undefined)
        throw new TypeError("the 'shared' transport needs the ring's buffer");
      buffer = shared;
    } else {
      buffer = createMixRingBuffer(ringOptions, false);
    }
    const opened = createMixRingReader(ringOptions, buffer);
    if (transport === 'port') privateRing = createMixRingWriter(ringOptions, buffer);
    reader = opened;
    feeder = port;
    port.onmessage = onFeederMessage;
    // A seek that came first is applied to the ring now.
    if (epoch !== 0) {
      opened.seek(epoch, epochStart);
      port.postMessage({ type: 'flushed', epoch, frame: epochStart });
    }
  }

  function handleStats(id: number): void {
    hostPort.postMessage({
      type: 'stats',
      id,
      stats: {
        transport,
        playing,
        primed: reader !== null && reader.isPrimed(),
        epoch,
        position,
        anchor: anchorSet ? { position: anchorPosition, contextFrame: anchorContextFrame } : null,
        quantaMixed,
        framesMissing: reader === null ? 0 : reader.missing(),
        anchorJumps,
      },
    });
  }

  function handleClose(): void {
    closed = true;
    playing = false;
    plan = null;
    reader = null;
    privateRing = null;
    if (feeder !== null) {
      feeder.onmessage = null;
      feeder.close();
      feeder = null;
    }
    hostPort.onmessage = null;
  }

  function onHostMessage(event: MessageEvent<unknown>): void {
    if (closed) return;
    const message = event.data as MixHostToProcessor | null;
    if (typeof message !== 'object' || message === null) return;
    if (failed && message.type !== 'stats' && message.type !== 'close') return;
    try {
      switch (message.type) {
        case 'connect':
          handleConnect(message.port, message.buffer);
          break;
        case 'plan':
          plan = message.plan;
          break;
        case 'seek':
          handleSeek(message);
          break;
        case 'play':
          if (!playing) anchorPending = true;
          playing = true;
          break;
        case 'pause':
          playing = false;
          break;
        case 'stats':
          handleStats(message.id);
          break;
        case 'close':
          handleClose();
          break;
      }
    } catch (error) {
      fail(errorText(error));
    }
  }

  function handleFrames(message: MixFramesMessage): void {
    // With 'shared' the feeder writes in place and sends no blocks.
    if (privateRing === null || feeder === null) return;
    const { block, samples } = message;
    if (block.epoch === epoch) privateRing.apply(block, samples);
    const buffer = samples.buffer as ArrayBuffer;
    feeder.postMessage({ type: 'returned', buffer }, { transfer: [buffer] });
  }

  function onFeederMessage(event: MessageEvent<unknown>): void {
    if (closed || failed) return;
    const message = event.data as MixFeederToProcessor | null;
    if (typeof message !== 'object' || message === null) return;
    try {
      if (message.type === 'frames') {
        handleFrames(message);
      } else if (message.type === 'primed') {
        if (privateRing !== null && message.epoch === epoch) privateRing.markPrimed(message.epoch);
      }
    } catch (error) {
      fail(errorText(error));
    }
  }

  try {
    const options = readOptions(rawOptions);
    transport = options.transport;
    ringOptions = options.ring;
    if (scope.sampleRate !== MIX_SAMPLE_RATE) {
      throw new RangeError(
        `the mix runs at ${MIX_SAMPLE_RATE} Hz, the worklet scope at ${scope.sampleRate} Hz`,
      );
    }
  } catch (error) {
    fail(errorText(error));
  }
  hostPort.onmessage = onHostMessage;

  return {
    process(outputs) {
      if (failed || closed) return false;
      if (!playing || plan === null || reader === null || !reader.isPrimed()) return true;
      const channels = outputs[0];
      const left = channels?.[0];
      if (channels === undefined || left === undefined || left.length === 0) return true;
      const right = channels[1];
      const frames = left.length;

      try {
        if (frames * CHANNELS > scratch.length) scratch = allocator.float32(frames * CHANNELS);
        if (anchorPending) {
          anchorPending = false;
          anchorSet = true;
          anchorPosition = position;
          anchorContextFrame = scope.currentFrame;
          postAnchor('start');
        } else if (scope.currentFrame !== mixedEndFrame) {
          anchorJumps += 1;
          postAnchor('jump');
        }
        mixedEndFrame = scope.currentFrame + frames;
        const missing = mixer.mix(plan, position, frames, scratch, reader);
        for (let n = 0; n < frames; n++) {
          left[n] = scratch[n * CHANNELS]!;
          if (right !== undefined) right[n] = scratch[n * CHANNELS + 1]!;
        }
        if (missing > 0) reader.addMissing(missing);
        position += frames;
        quantaMixed += 1;
        reader.publishPosition(position);
        if (transport === 'port' && feeder !== null && quantaMixed % MIX_POSITION_QUANTA === 0) {
          feeder.postMessage({ type: 'position', epoch, played: position - epochStart });
        }
        if (position - epochStart >= rolloverFrames) startEpoch(epoch + 1, position);
      } catch (error) {
        fail(errorText(error));
        return false;
      }
      return true;
    },
  };
}
