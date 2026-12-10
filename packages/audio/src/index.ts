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
