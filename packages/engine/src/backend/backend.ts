/** An RGBA colour, each channel 0–1. */
export interface Rgba {
  readonly red: number;
  readonly green: number;
  readonly blue: number;
  readonly alpha: number;
}

/** A texture with its framebuffer; the backend that made it knows what is behind the handle. */
export interface BackendTarget {
  readonly width: number;
  readonly height: number;
}

export interface BackendLimits {
  readonly maxTextureSize: number;
  readonly maxViewportWidth: number;
  readonly maxViewportHeight: number;
}

/** What the worker needs of a loss event: the browser restores the context only if it is cancelled (K2). */
export interface ContextLossEvent {
  preventDefault(): void;
}

/**
 * The engine's own interface over the GPU, so a WebGPU backend can be added without changing `renderFrame`
 * (architecture section 2). It is not a platform adapter: no platform implements it.
 */
export interface RenderBackend {
  readonly limits: BackendLimits;
  readonly renderer: string;
  createTarget(width: number, height: number): BackendTarget;
  deleteTarget(target: BackendTarget): void;
  clear(target: BackendTarget, color: Rgba): void;
  /** Copies a target of the canvas size to the canvas. */
  present(target: BackendTarget): void;
  setCanvasSize(width: number, height: number): void;
  isContextLost(): boolean;
  onContextLost(listener: (event: ContextLossEvent) => void): void;
  onContextRestored(listener: () => void): void;
  /** K5: `false` when the browser cannot simulate a loss. */
  loseContext(): boolean;
  restoreContext(): void;
}
