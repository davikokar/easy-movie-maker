export { startEngineWorker } from './worker/index';
export type { EngineWorkerOptions } from './worker/index';
export { createFrameRenderer } from './render/frame-renderer';
export type {
  FrameProblem,
  FrameRenderer,
  FrameRendererOptions,
  FrameRendererResult,
  RenderedFrame,
} from './render/frame-renderer';
export type { FrameRequest, FrameSource, SourceFrame } from './source/index';
export type {
  EngineDiagnostic,
  EnginePort,
  FrameSkipReason,
  HostMessage,
  WorkerMessage,
} from './protocol/index';

export const PACKAGE_NAME = '@moviemaker/engine';
