import type { BackendProgram, BackendTarget, RenderBackend } from '../backend/index';

/** `(t − start) / (end − start)` in double precision, limited to `[0, 1]`; an empty or reversed interval is 1. */
export function progress(t: number, start: number, end: number): number {
  if (end <= start) return 1;
  return Math.min(1, Math.max(0, (t - start) / (end - start)));
}

export interface ShaderPass {
  readonly program: BackendProgram;
  /** The outgoing and the incoming picture, each of the output's size. */
  readonly from: BackendTarget;
  readonly to: BackendTarget;
  readonly output: BackendTarget;
  readonly progress: number;
}

/** One program run over the whole output; each fragment reads its own pixel of both inputs. */
export function runShaderPass(backend: Pick<RenderBackend, 'runProgram'>, pass: ShaderPass): void {
  const { program, from, to, output } = pass;
  if (output === from || output === to) {
    throw new Error('a shader pass cannot write to one of its inputs');
  }
  backend.runProgram(output, {
    program,
    destination: { x: 0, y: 0, width: output.width, height: output.height },
    inputs: [
      { uniform: 'u_from', image: from, filter: 'nearest' },
      { uniform: 'u_to', image: to, filter: 'nearest' },
    ],
    uniforms: { u_progress: pass.progress, u_resolution: [output.width, output.height] },
  });
}
