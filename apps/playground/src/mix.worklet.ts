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
