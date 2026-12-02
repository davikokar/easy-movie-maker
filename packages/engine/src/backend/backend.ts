import type { SourceFrame } from '../source/index';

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

/** An uploaded source picture; row 0 of the texture is the picture's top (B6). */
export interface BackendTexture {
  readonly width: number;
  readonly height: number;
}

/** A whole-pixel rectangle of a target, origin at the bottom left (the framebuffer's), y upward. */
export interface TargetRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/**
 * `[a, b, c, d, e, f]` maps a point (u, v) of the destination rectangle's unit square, origin at its bottom left,
 * to the image's texture coordinates: `s = a·u + c·v + e`, `t = b·u + d·v + f`.
 */
export type ImageMatrix = readonly [number, number, number, number, number, number];

/** B8: one image drawn onto a target. A target's rows run bottom up, an uploaded texture's top down. */
export interface ImageDraw {
  readonly image: BackendTarget | BackendTexture;
  readonly destination: TargetRect;
  readonly matrix: ImageMatrix;
  readonly filter: 'nearest' | 'linear';
  /** On: source alpha over what the target holds, output alpha kept; off: the target is overwritten. */
  readonly blend: boolean;
}

/** A compiled and linked fragment program; the backend knows what is behind the handle. */
export interface BackendProgram {
  readonly id: number;
}

/** One image a program samples, bound to the sampler `uniform` of its shader. */
export interface ProgramInput {
  readonly uniform: string;
  readonly image: BackendTarget | BackendTexture;
  readonly filter: 'nearest' | 'linear';
}

/** B11: one program run over `destination`; `inputs` take texture units 0, 1, … in this order. */
export interface ProgramRun {
  readonly program: BackendProgram;
  readonly destination: TargetRect;
  readonly inputs: readonly ProgramInput[];
  readonly uniforms: Readonly<Record<string, number | readonly [number, number]>>;
}

/** B13: a shader that did not compile or a program that did not link, with the driver's info log. */
export class ProgramError extends Error {
  readonly stage: 'compile' | 'link';
  readonly log: string;

  constructor(stage: 'compile' | 'link', log: string) {
    super(`program ${stage} failed: ${log}`);
    this.name = 'ProgramError';
    this.stage = stage;
    this.log = log;
  }
}

export interface BackendLimits {
  readonly maxTextureSize: number;
  readonly maxViewportWidth: number;
  readonly maxViewportHeight: number;
}

/** The largest width or height of a target or texture (P4, S6). */
export const largestSize = (limits: BackendLimits): number =>
  Math.min(limits.maxTextureSize, limits.maxViewportWidth, limits.maxViewportHeight);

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
  /** B6: uploads `frame` at `width × height`, downscaling first when that differs from its size (B7); never closes it. */
  createTexture(frame: SourceFrame, width: number, height: number): BackendTexture;
  deleteTexture(texture: BackendTexture): void;
  draw(target: BackendTarget, draw: ImageDraw): void;
  /** B11: `fragment` is a whole GLSL ES 3.00 shader reading `v_uv`; throws `ProgramError`. */
  createProgram(fragment: string): BackendProgram;
  /** B15: throws for a handle the backend no longer knows, such as one from before a context loss. */
  deleteProgram(program: BackendProgram): void;
  /** B14, B16: throws before any GL call for a feedback input, more than 8 inputs, or an unknown handle. */
  runProgram(target: BackendTarget, run: ProgramRun): void;
  /** B10: RGBA bytes of a target, rows top to bottom. */
  readPixels(target: BackendTarget): Uint8Array;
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
