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
export { createMediaJobClient } from './jobs/client';
export type { JobHandle, MediaJobClient } from './jobs/client';
export { MEDIA_JOB_DEFAULTS, startMediaJobWorker } from './jobs/host';
export type { MediaJobWorkerOptions } from './jobs/host';
export type { ThumbnailSide } from './jobs/cache';
export type { JobFailureCode } from './jobs/job-failure';
export type { JobInputs, JobKind, JobOutcome, JobOutputs, JobPort } from './jobs/protocol';
export type { JobPriority } from './jobs/scheduler';
export { createPreparedAudioSource } from './prepared-audio/source';
export type {
  MediaPreparedAudio,
  MediaPreparedAudioFailure,
  MediaPreparedAudioFailureCode,
  MediaPreparedAudioResult,
  MediaPreparedAudioSource,
  PreparedAudioSourceOptions,
} from './prepared-audio/source';
export { createMovieWriter } from './movie-writer';
export type {
  MovieBlockSink,
  MovieWriter,
  MovieWriterFailure,
  MovieWriterFailureCode,
  MovieWriterResult,
  MovieWriterSettings,
} from './movie-writer';
