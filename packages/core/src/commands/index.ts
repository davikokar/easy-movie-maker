export { addAssets } from './assets';
export {
  DEFAULT_PHOTO_DURATION,
  addClips,
  removeClips,
  reorderClips,
  setClipDuration,
  trimClip,
} from './visual-clips';
export { DEFAULT_TRANSITION_DURATION, maxTransitionDuration, setTransition } from './transitions';
export { setPanZoom } from './pan-zoom';
export { addMusicClip, moveMusicClip, trimMusicClip } from './music';
export type {
  CommandApplied,
  CommandContext,
  CommandName,
  CommandRejected,
  CommandResult,
  IdGenerator,
  NewAsset,
  NewVisualClip,
  Notice,
  NoticeCode,
  NoticeSeverity,
  PanZoom,
  Rejection,
  RejectionCode,
  TransitionArgument,
} from './types';
