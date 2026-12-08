export const PACKAGE_NAME = '@moviemaker/media';

export { probeAsset } from './probe-asset';
export type {
  MediaFailure,
  MediaFailureCode,
  MediaResult,
  ProbeDiagnostic,
  ProbeDiagnosticCode,
  ProbedAsset,
  ProbedMedia,
} from './result';
export { createMediaFrameSource } from './frame-source';
export type {
  FrameSourceDiagnostic,
  FrameSourceDiagnosticCode,
  FrameSourceStats,
  MediaFrame,
  MediaFrameRequest,
  MediaFrameSource,
  MediaFrameSourceOptions,
} from './frame-source';
export { DEFAULT_MAX_DECODERS, FRAME_SOURCE_TUNING } from './frame-tuning';
export type { FrameSourceTuning } from './frame-tuning';
export { CAPABILITY_CHECKS, checkVideoDecode, probeMediaCapabilities } from './capabilities';
export type {
  CapabilityOptions,
  CodecApis,
  CodecCheck,
  CodecCheckKind,
  CodecSupport,
  MediaCapabilities,
} from './capabilities';
