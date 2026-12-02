import { describe, expect, it } from 'vitest';

import type { ProgramRun } from '../backend/index';
import { progress, runShaderPass } from './index';

describe('progress', () => {
  it.each([
    ['at the start', 1_000_000, 1_000_000, 3_000_000, 0],
    ['a quarter in', 1_500_000, 1_000_000, 3_000_000, 0.25],
    ['half way', 2_000_000, 1_000_000, 3_000_000, 0.5],
    ['at the last microsecond', 2_999_999, 1_000_000, 3_000_000, 0.9999995],
    ['at the end', 3_000_000, 1_000_000, 3_000_000, 1],
    ['before the start', 0, 1_000_000, 3_000_000, 0],
    ['after the end', 9_000_000, 1_000_000, 3_000_000, 1],
    ['of an interval that ends where it starts', 5, 5, 5, 1],
    ['of a reversed interval', 0, 5, 1, 1],
  ])('is %s', (_name, t, start, end, expected) => {
    expect(progress(t, start, end)).toBeCloseTo(expected, 12);
  });

  it('divides in double precision, not by whole microseconds', () => {
    expect(progress(1, 0, 3)).toBe(1 / 3);
  });
});

describe('runShaderPass', () => {
  const from = { width: 640, height: 360 };
  const to = { width: 640, height: 360 };
  const output = { width: 640, height: 360 };
  const program = { id: 7 };
  const run = (pass: Parameters<typeof runShaderPass>[1]) => {
    const calls: { target: object; run: ProgramRun }[] = [];
    runShaderPass(
      { runProgram: (target, programRun) => void calls.push({ target, run: programRun }) },
      pass,
    );
    return calls;
  };

  it('runs the program once over the whole output with both pictures and the uniforms', () => {
    const calls = run({ program, from, to, output, progress: 0.25 });

    expect(calls).toHaveLength(1);
    expect(calls[0]?.target).toBe(output);
    expect(calls[0]?.run).toStrictEqual({
      program,
      destination: { x: 0, y: 0, width: 640, height: 360 },
      inputs: [
        { uniform: 'u_from', image: from, filter: 'nearest' },
        { uniform: 'u_to', image: to, filter: 'nearest' },
      ],
      uniforms: { u_progress: 0.25, u_resolution: [640, 360] },
    });
    expect(calls[0]?.run.inputs[0]?.image).toBe(from);
    expect(calls[0]?.run.inputs[1]?.image).toBe(to);
  });

  it.each([
    ['the outgoing picture', { from: output, to }],
    ['the incoming picture', { from, to: output }],
  ])('throws, before any call, when the output is %s', (_name, inputs) => {
    const calls: unknown[] = [];
    const pass = { program, ...inputs, output, progress: 0 };

    expect(() => runShaderPass({ runProgram: () => void calls.push(1) }, pass)).toThrow(
      'cannot write to one of its inputs',
    );
    expect(calls).toHaveLength(0);
  });
});
