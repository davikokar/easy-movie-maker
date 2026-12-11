export const PACKAGE_NAME = '@moviemaker/audio';

export { MIX_CHANNELS, MIX_SAMPLE_RATE } from './prepared-audio';
export type {
  PreparedAudio,
  PreparedAudioFailure,
  PreparedAudioFailureCode,
  PreparedAudioResult,
  PreparedAudioSource,
} from './prepared-audio';

export { createAudioMixer } from './mixer';
export type { AudioMixer, MixPlan, MixSource } from './mixer';
export { createMixFeed } from './mix-feed';
export type {
  MixFeed,
  MixFeedIssue,
  MixFeedIssueCode,
  MixFeedOptions,
  MixFillResult,
} from './mix-feed';

export type { MixTransport } from './mix-protocol';
export { MIX_PROCESSOR_NAME, defineMixProcessor } from './mix-processor';
export type { MixProcessor, MixProcessorBase, MixWorkletScope } from './mix-processor';
export { startMixFeeder } from './mix-feeder';
export type { MixFeederOptions, MixFeederScope } from './mix-feeder';
export { chooseMixTransport, createMixPreviewHost } from './mix-preview-host';
export type {
  MixPreviewFailure,
  MixPreviewFailureCode,
  MixPreviewHost,
  MixPreviewHostOptions,
  MixPreviewResult,
  MixPreviewStats,
} from './mix-preview-host';
