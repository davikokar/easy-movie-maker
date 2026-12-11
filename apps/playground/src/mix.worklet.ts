import { MIX_PROCESSOR_NAME, defineMixProcessor } from '@moviemaker/audio';
import type { MixProcessorBase, MixWorkletScope } from '@moviemaker/audio';

// The worklet scope's globals, which no library of this project declares.
declare const AudioWorkletProcessor: new (options?: unknown) => MixProcessorBase;
declare function registerProcessor(
  name: string,
  processor: new (...args: never[]) => unknown,
): void;

// In the worklet scope, `globalThis` has `sampleRate` and `currentFrame`.
const scope = globalThis as unknown as MixWorkletScope;

registerProcessor(MIX_PROCESSOR_NAME, defineMixProcessor(AudioWorkletProcessor, scope));

// The test tap: it passes its input on unchanged and keeps the last 2^20 frames of it by context
// frame, for the page to read back and compare with the mixer's own output. Its name and
// messages are restated in mix-preview-check.ts, which cannot import this module.
const TAP_PROCESSOR_NAME = 'moviemaker-mix-tap';
const TAP_HISTORY_FRAMES = 1 << 20;

interface TapRequest {
  readonly type: 'tap-state' | 'tap-read';
  readonly id: number;
  readonly from?: number;
  readonly frames?: number;
}

class MixTapProcessor extends AudioWorkletProcessor {
  private readonly history = [
    new Float32Array(TAP_HISTORY_FRAMES),
    new Float32Array(TAP_HISTORY_FRAMES),
  ];
  // The context frame the last quantum began at, and its length; -1 before the first.
  private lastQuantumStart = -1;
  private lastQuantumFrames = 0;

  constructor(options?: unknown) {
    super(options);
    this.port.onmessage = (event: MessageEvent<TapRequest>) => this.answer(event.data);
  }

  process(inputs: Float32Array[][], outputs: Float32Array[][]): boolean {
    const input = inputs[0];
    const output = outputs[0];
    const frames = output?.[0]?.length ?? 0;
    const start = scope.currentFrame;
    for (let channel = 0; channel < 2; channel++) {
      const source = input?.[channel];
      const target = output?.[channel];
      const kept = this.history[channel]!;
      for (let n = 0; n < frames; n++) {
        const sample = source === undefined || source.length === 0 ? 0 : source[n]!;
        kept[(start + n) % TAP_HISTORY_FRAMES] = sample;
        if (target !== undefined) target[n] = sample;
      }
    }
    this.lastQuantumStart = start;
    this.lastQuantumFrames = frames;
    return true;
  }

  private answer(request: TapRequest): void {
    const end = this.lastQuantumStart < 0 ? 0 : this.lastQuantumStart + this.lastQuantumFrames;
    if (request.type === 'tap-state') {
      this.port.postMessage({
        type: 'tap-state',
        id: request.id,
        lastQuantumStart: this.lastQuantumStart,
        lastQuantumFrames: this.lastQuantumFrames,
      });
      return;
    }
    const from = request.from ?? 0;
    const frames = request.frames ?? 0;
    const held = from >= Math.max(0, end - TAP_HISTORY_FRAMES) && from + frames <= end;
    const left = new Float32Array(held ? frames : 0);
    const right = new Float32Array(held ? frames : 0);
    if (held) {
      for (let n = 0; n < frames; n++) {
        left[n] = this.history[0]![(from + n) % TAP_HISTORY_FRAMES]!;
        right[n] = this.history[1]![(from + n) % TAP_HISTORY_FRAMES]!;
      }
    }
    this.port.postMessage({ type: 'tap-window', id: request.id, held, from, frames, left, right }, [
      left.buffer,
      right.buffer,
    ]);
  }
}

registerProcessor(TAP_PROCESSOR_NAME, MixTapProcessor);
