import { afterEach, describe, expect, it, vi } from 'vitest';

import type { SourceFrame } from '../source/index';
import { ProgramError, createWebGL2Backend } from './index';
import type { BackendTarget, BackendTexture, ProgramRun, RenderBackend } from './index';

const NO_ERROR = 0;
const INVALID_OPERATION = 0x502;
const FRAMEBUFFER_COMPLETE = 0x8cd5;
const FRAMEBUFFER_INCOMPLETE = 0x8cd6;

const CONSTANTS = [
  'TEXTURE_2D',
  'RGBA8',
  'RGBA',
  'UNSIGNED_BYTE',
  'UNPACK_FLIP_Y_WEBGL',
  'UNPACK_PREMULTIPLY_ALPHA_WEBGL',
  'UNPACK_COLORSPACE_CONVERSION_WEBGL',
  'BROWSER_DEFAULT_WEBGL',
  'TEXTURE_MIN_FILTER',
  'TEXTURE_MAG_FILTER',
  'TEXTURE_WRAP_S',
  'TEXTURE_WRAP_T',
  'LINEAR',
  'CLAMP_TO_EDGE',
  'FRAMEBUFFER',
  'COLOR_ATTACHMENT0',
  'MAX_VIEWPORT_DIMS',
  'MAX_TEXTURE_SIZE',
  'RENDERER',
  'VERTEX_SHADER',
  'FRAGMENT_SHADER',
  'COMPILE_STATUS',
  'LINK_STATUS',
  'ACTIVE_UNIFORMS',
  'TEXTURE0',
  'NEAREST',
  'BLEND',
  'TRIANGLE_STRIP',
  'DRAW_FRAMEBUFFER',
  'ARRAY_BUFFER',
  'STATIC_DRAW',
  'FLOAT',
];

interface FakeGlOptions {
  texImage2D?: () => void;
  framebufferTexture2D?: () => void;
  error?: number;
  framebufferStatus?: number;
  /** The stage whose shader fails to compile. */
  compileFails?: 'vertex' | 'fragment';
  linkFails?: boolean;
  /** The uniforms every linked program declares. */
  uniforms?: string[];
}

interface FakeObject {
  kind: string;
  id: number;
  name?: string;
  stage?: 'vertex' | 'fragment';
}

// Records each call as `name:ids`; objects the backend creates are numbered `1`, `2`, ...
function makeFakeGl(options: FakeGlOptions = {}) {
  const calls: string[] = [];
  const sources: string[] = [];
  const state = { blend: false };
  let nextId = 1;
  const made = (kind: string, extra: Partial<FakeObject> = {}): FakeObject => ({
    kind,
    id: nextId++,
    ...extra,
  });
  const idOf = (object: unknown) => (object as { id: number } | null)?.id ?? 'null';
  const uniforms = options.uniforms ?? [];

  const gl: Record<string, unknown> = {
    NO_ERROR,
    FRAMEBUFFER_COMPLETE,
    createTexture: () => made('texture'),
    createFramebuffer: () => made('framebuffer'),
    deleteTexture: (texture: unknown) => calls.push(`deleteTexture:${idOf(texture)}`),
    deleteFramebuffer: (framebuffer: unknown) =>
      calls.push(`deleteFramebuffer:${idOf(framebuffer)}`),
    texImage2D: () => {
      calls.push('texImage2D');
      options.texImage2D?.();
    },
    framebufferTexture2D: () => {
      calls.push('framebufferTexture2D');
      options.framebufferTexture2D?.();
    },
    checkFramebufferStatus: () => options.framebufferStatus ?? FRAMEBUFFER_COMPLETE,
    getError: () => options.error ?? NO_ERROR,
    getParameter: (name: unknown) =>
      name === gl['MAX_VIEWPORT_DIMS'] ? new Int32Array([4096, 4096]) : 4096,
    getExtension: () => null,
    bindTexture: (_target: unknown, texture: unknown) => calls.push(`bindTexture:${idOf(texture)}`),
    bindFramebuffer: (_target: unknown, framebuffer: unknown) =>
      calls.push(`bindFramebuffer:${idOf(framebuffer)}`),
    pixelStorei: () => undefined,
    texParameteri: (_target: unknown, name: unknown, value: unknown) => {
      if (name === gl['TEXTURE_MIN_FILTER']) {
        calls.push(`minFilter:${value === gl['NEAREST'] ? 'nearest' : 'linear'}`);
      }
    },
    createShader: (type: unknown) =>
      made('shader', { stage: type === gl['VERTEX_SHADER'] ? 'vertex' : 'fragment' }),
    shaderSource: (_shader: unknown, source: string) => sources.push(source),
    compileShader: () => undefined,
    getShaderParameter: (shader: FakeObject) => shader.stage !== options.compileFails,
    getShaderInfoLog: () => 'shader log',
    createProgram: () => made('program'),
    attachShader: (program: unknown, shader: unknown) =>
      calls.push(`attachShader:${idOf(program)}:${idOf(shader)}`),
    detachShader: (program: unknown, shader: unknown) =>
      calls.push(`detachShader:${idOf(program)}:${idOf(shader)}`),
    deleteShader: (shader: unknown) => calls.push(`deleteShader:${idOf(shader)}`),
    deleteProgram: (program: unknown) => calls.push(`deleteProgram:${idOf(program)}`),
    linkProgram: () => undefined,
    getProgramParameter: (_program: unknown, name: unknown) =>
      name === gl['LINK_STATUS'] ? options.linkFails !== true : uniforms.length,
    getProgramInfoLog: () => 'program log',
    getActiveUniform: (_program: unknown, index: number) => ({ name: uniforms[index] }),
    getUniformLocation: (_program: unknown, name: string) => {
      calls.push(`getUniformLocation:${name}`);
      return uniforms.includes(name) ? made('location', { name }) : null;
    },
    createVertexArray: () => made('vertexArray'),
    createBuffer: () => made('buffer'),
    bindVertexArray: (array: unknown) => calls.push(`bindVertexArray:${idOf(array)}`),
    bindBuffer: () => undefined,
    bufferData: () => undefined,
    enableVertexAttribArray: () => undefined,
    vertexAttribPointer: () => undefined,
    useProgram: (program: unknown) => calls.push(`useProgram:${idOf(program)}`),
    viewport: (x: number, y: number, width: number, height: number) =>
      calls.push(`viewport:${x},${y},${width},${height}`),
    activeTexture: (unit: number) =>
      calls.push(`activeTexture:${unit - (gl['TEXTURE0'] as number)}`),
    uniform1i: (location: FakeObject, value: number) =>
      calls.push(`uniform1i:${location.name}:${value}`),
    uniform1f: (location: FakeObject, value: number) =>
      calls.push(`uniform1f:${location.name}:${value}`),
    uniform2f: (location: FakeObject, a: number, b: number) =>
      calls.push(`uniform2f:${location.name}:${a},${b}`),
    enable: () => {
      state.blend = true;
    },
    disable: () => {
      state.blend = false;
    },
    drawArrays: () => calls.push('drawArrays'),
  };
  CONSTANTS.forEach((name, index) => {
    gl[name] = 0x2000 + index;
  });
  return { gl, calls, sources, state };
}

interface FakeScratch {
  width: number;
  height: number;
}

const stubScratchCanvases = (options: { drawImage?: () => void } = {}) => {
  const created: FakeScratch[] = [];
  class FakeOffscreenCanvas {
    width: number;
    height: number;
    constructor(width: number, height: number) {
      this.width = width;
      this.height = height;
      created.push(this);
    }
    getContext() {
      return { imageSmoothingQuality: 'low', drawImage: () => options.drawImage?.() };
    }
  }
  vi.stubGlobal('OffscreenCanvas', FakeOffscreenCanvas);
  return created;
};

const makeBackend = (options: FakeGlOptions = {}) => {
  const { gl, calls, sources, state } = makeFakeGl(options);
  const listeners = new Map<string, (() => void)[]>();
  const canvas = {
    getContext: () => gl,
    addEventListener: (type: string, listener: () => void) =>
      void listeners.set(type, [...(listeners.get(type) ?? []), listener]),
  };
  const backend = createWebGL2Backend(canvas as unknown as OffscreenCanvas);
  if (backend === undefined) throw new Error('the fake canvas gave no backend');
  const dispatch = (type: string) => listeners.get(type)?.forEach((listener) => listener());
  return { backend, calls, sources, state, dispatch };
};

const frameOf = (width: number, height: number) => ({ width, height }) as unknown as SourceFrame;

const catching = (action: () => unknown): unknown => {
  try {
    action();
  } catch (cause) {
    return cause;
  }
  return undefined;
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('createTexture', () => {
  it('deletes the texture and rethrows the same error when the upload throws', () => {
    const failure = new Error('upload refused');
    const { backend, calls } = makeBackend({
      texImage2D: () => {
        throw failure;
      },
    });

    const thrown = catching(() => backend.createTexture(frameOf(4, 4), 4, 4));

    expect(thrown).toBe(failure);
    expect(calls.filter((call) => call.startsWith('deleteTexture'))).toEqual(['deleteTexture:1']);
  });

  it('also shrinks the scratch canvas to 0 by 0 when a downscaled upload throws', () => {
    const failure = new Error('upload refused');
    const scratches = stubScratchCanvases();
    const { backend, calls } = makeBackend({
      texImage2D: () => {
        throw failure;
      },
    });

    const thrown = catching(() => backend.createTexture(frameOf(8, 8), 4, 4));

    expect(thrown).toBe(failure);
    expect(scratches).toEqual([{ width: 0, height: 0 }]);
    expect(calls.filter((call) => call.startsWith('deleteTexture'))).toEqual(['deleteTexture:1']);
  });

  it('deletes the texture and reports the code when the upload leaves a GL error', () => {
    const scratches = stubScratchCanvases();
    const { backend, calls } = makeBackend({ error: INVALID_OPERATION });

    const thrown = catching(() => backend.createTexture(frameOf(8, 8), 4, 4));

    expect(thrown).toEqual(new Error('texture upload failed (error 0x502)'));
    expect(scratches).toEqual([{ width: 0, height: 0 }]);
    expect(calls.filter((call) => call.startsWith('deleteTexture'))).toEqual(['deleteTexture:1']);
  });

  it('shrinks the scratch canvas and keeps the texture when the upload succeeds', () => {
    const scratches = stubScratchCanvases();
    const { backend, calls } = makeBackend();

    const texture = backend.createTexture(frameOf(8, 8), 4, 4);

    expect(texture).toEqual({ width: 4, height: 4 });
    expect(scratches).toEqual([{ width: 0, height: 0 }]);
    expect(calls.filter((call) => call.startsWith('deleteTexture'))).toEqual([]);
  });

  it('shrinks the scratch canvas without creating a texture when the downscale draw throws', () => {
    const failure = new Error('draw refused');
    const scratches = stubScratchCanvases({
      drawImage: () => {
        throw failure;
      },
    });
    const { backend, calls } = makeBackend();

    const thrown = catching(() => backend.createTexture(frameOf(8, 8), 4, 4));

    expect(thrown).toBe(failure);
    expect(scratches).toEqual([{ width: 0, height: 0 }]);
    expect(calls).toEqual([]);
  });
});

describe('createTarget', () => {
  const create = (backend: RenderBackend) => backend.createTarget(16, 16);

  it('deletes its framebuffer and texture and rethrows when a call throws before the check', () => {
    const failure = new Error('attach refused');
    const { backend, calls } = makeBackend({
      framebufferTexture2D: () => {
        throw failure;
      },
    });

    const thrown = catching(() => create(backend));

    expect(thrown).toBe(failure);
    expect(calls.filter((call) => call.startsWith('delete'))).toEqual([
      'deleteFramebuffer:2',
      'deleteTexture:1',
    ]);
  });

  it('deletes its framebuffer and texture when the framebuffer is incomplete', () => {
    const { backend, calls } = makeBackend({ framebufferStatus: FRAMEBUFFER_INCOMPLETE });

    const thrown = catching(() => create(backend));

    expect(thrown).toEqual(new Error('incomplete framebuffer (status 0x8cd6)'));
    expect(calls.filter((call) => call.startsWith('delete'))).toEqual([
      'deleteFramebuffer:2',
      'deleteTexture:1',
    ]);
  });

  it('keeps both when the framebuffer is complete', () => {
    const { backend, calls } = makeBackend();

    const target = create(backend);

    expect(target).toEqual({ width: 16, height: 16 });
    expect(calls.filter((call) => call.startsWith('delete'))).toEqual([]);
  });
});

const UNIFORMS = ['u_from', 'u_to', 'u_progress', 'u_resolution'];

const only = (calls: string[], prefix: string) => calls.filter((call) => call.startsWith(prefix));

describe('createProgram', () => {
  it('throws a compile ProgramError with the driver log and deletes the shaders and program', () => {
    const { backend, calls } = makeBackend({ compileFails: 'fragment' });

    const thrown = catching(() => backend.createProgram('broken'));

    expect(thrown).toBeInstanceOf(ProgramError);
    expect(thrown).toMatchObject({ stage: 'compile', log: 'shader log' });
    expect(only(calls, 'delete').sort()).toEqual([
      'deleteProgram:1',
      'deleteShader:2',
      'deleteShader:3',
    ]);
  });

  it('stops at a vertex shader that does not compile and deletes what it made', () => {
    const { backend, calls } = makeBackend({ compileFails: 'vertex' });

    const thrown = catching(() => backend.createProgram('fragment'));

    expect(thrown).toMatchObject({ stage: 'compile' });
    expect(only(calls, 'attachShader')).toEqual([]);
    expect(only(calls, 'delete').sort()).toEqual(['deleteProgram:1', 'deleteShader:2']);
  });

  it('throws a link ProgramError with the driver log and deletes the shaders and program', () => {
    const { backend, calls } = makeBackend({ linkFails: true, uniforms: UNIFORMS });

    const thrown = catching(() => backend.createProgram('fragment'));

    expect(thrown).toBeInstanceOf(ProgramError);
    expect(thrown).toMatchObject({ stage: 'link', log: 'program log' });
    expect(only(calls, 'delete').sort()).toEqual([
      'deleteProgram:1',
      'deleteShader:2',
      'deleteShader:3',
    ]);
    expect(only(calls, 'getUniformLocation')).toEqual([]);
  });

  it('detaches and deletes the shaders once linked and keeps the program', () => {
    const { backend, calls } = makeBackend({ uniforms: UNIFORMS });

    const program = backend.createProgram('fragment');

    expect(program).toEqual({ id: expect.any(Number) });
    expect(only(calls, 'detachShader')).toEqual(['detachShader:1:2', 'detachShader:1:3']);
    expect(only(calls, 'deleteShader')).toEqual(['deleteShader:2', 'deleteShader:3']);
    expect(only(calls, 'deleteProgram')).toEqual([]);
  });

  it('links the fragment source as given to a vertex shader that writes v_uv', () => {
    const { backend, sources } = makeBackend();

    backend.createProgram('the fragment source');

    expect(sources[0]).toMatch(/^#version 300 es\n/);
    expect(sources[0]).toContain('out vec2 v_uv;');
    expect(sources[1]).toBe('the fragment source');
  });

  it('looks each declared uniform up once, however often the program runs', () => {
    const { backend, calls, ...rig } = programRig();

    backend.runProgram(rig.target, rig.run());
    backend.runProgram(rig.target, rig.run());

    expect(only(calls, 'getUniformLocation')).toEqual(
      UNIFORMS.map((name) => `getUniformLocation:${name}`),
    );
  });
});

// A backend with a program declaring `UNIFORMS`, a target to draw into, and two inputs to read.
function programRig(options: FakeGlOptions = {}) {
  const made = makeBackend({ uniforms: UNIFORMS, ...options });
  const program = made.backend.createProgram('fragment');
  const target = made.backend.createTarget(16, 16);
  const from: BackendTarget = made.backend.createTarget(16, 16);
  const to: BackendTexture = made.backend.createTexture(frameOf(4, 4), 4, 4);
  const run = (overrides: Partial<ProgramRun> = {}): ProgramRun => ({
    program,
    destination: { x: 0, y: 0, width: 16, height: 16 },
    inputs: [
      { uniform: 'u_from', image: from, filter: 'nearest' },
      { uniform: 'u_to', image: to, filter: 'linear' },
    ],
    uniforms: { u_progress: 0.25, u_resolution: [640, 360] },
    ...overrides,
  });
  return { ...made, program, target, from, to, run };
}

describe('runProgram', () => {
  it('binds the inputs to units 0, 1, ... with their sampler and filter, sets the uniforms, draws, and unbinds', () => {
    const { backend, calls, target, run } = programRig();
    backend.runProgram(target, run());
    const before = calls.length;

    backend.runProgram(target, run());

    expect(calls.slice(before)).toEqual([
      'bindFramebuffer:9',
      'viewport:0,0,16,16',
      'useProgram:1',
      'bindVertexArray:13',
      'activeTexture:0',
      'bindTexture:10',
      'minFilter:nearest',
      'uniform1i:u_from:0',
      'activeTexture:1',
      'bindTexture:12',
      'minFilter:linear',
      'uniform1i:u_to:1',
      'uniform1f:u_progress:0.25',
      'uniform2f:u_resolution:640,360',
      'drawArrays',
      'activeTexture:1',
      'bindTexture:null',
      'activeTexture:0',
      'bindTexture:null',
      'useProgram:null',
      'bindVertexArray:null',
      'bindFramebuffer:null',
    ]);
  });

  it('skips a uniform or sampler the shader does not declare, without error', () => {
    const { backend, calls, target, from, run } = programRig();
    const before = calls.length;

    backend.runProgram(
      target,
      run({
        inputs: [{ uniform: 'u_absent', image: from, filter: 'linear' }],
        uniforms: { u_missing: 1, u_also_missing: [1, 2], u_progress: 0.5 },
      }),
    );

    expect(only(calls.slice(before), 'uniform')).toEqual(['uniform1f:u_progress:0.5']);
    expect(only(calls.slice(before), 'drawArrays')).toEqual(['drawArrays']);
  });

  it('leaves blending off', () => {
    const { backend, state, target, run } = programRig();
    state.blend = true;

    backend.runProgram(target, run());

    expect(state.blend).toBe(false);
  });

  it('throws before any GL call for an input that is the target itself', () => {
    const { backend, calls, target, run } = programRig();
    const before = calls.length;

    const thrown = catching(() =>
      backend.runProgram(
        target,
        run({ inputs: [{ uniform: 'u_from', image: target, filter: 'linear' }] }),
      ),
    );

    expect(thrown).toBeInstanceOf(Error);
    expect(calls.length).toBe(before);
  });

  it('accepts eight inputs and throws before any GL call for nine', () => {
    const { backend, calls, target, to, run } = programRig();
    const inputs = (count: number): ProgramRun['inputs'] =>
      Array.from({ length: count }, () => ({ uniform: 'u_to', image: to, filter: 'linear' }));
    backend.runProgram(target, run({ inputs: inputs(8) }));
    const before = calls.length;

    const thrown = catching(() => backend.runProgram(target, run({ inputs: inputs(9) })));

    expect(thrown).toBeInstanceOf(Error);
    expect(calls.length).toBe(before);
  });

  it('throws before any GL call for an image or program the backend does not know', () => {
    const { backend, calls, target, run } = programRig();
    const before = calls.length;

    const foreignImage = catching(() =>
      backend.runProgram(
        target,
        run({ inputs: [{ uniform: 'u_from', image: { width: 1, height: 1 }, filter: 'linear' }] }),
      ),
    );
    const foreignProgram = catching(() => backend.runProgram(target, run({ program: { id: 99 } })));

    expect(foreignImage).toBeInstanceOf(Error);
    expect(foreignProgram).toBeInstanceOf(Error);
    expect(calls.length).toBe(before);
  });
});

describe('deleteProgram', () => {
  it('deletes the program and forgets its handle', () => {
    const { backend, calls, target, program, run } = programRig();

    backend.deleteProgram(program);

    expect(only(calls, 'deleteProgram')).toEqual(['deleteProgram:1']);
    expect(catching(() => backend.runProgram(target, run()))).toBeInstanceOf(Error);
    expect(catching(() => backend.deleteProgram(program))).toBeInstanceOf(Error);
    expect(only(calls, 'deleteProgram')).toEqual(['deleteProgram:1']);
  });
});

describe('a lost context', () => {
  it.each(['webglcontextlost', 'webglcontextrestored'])(
    'forgets every program without deleting it on %s',
    (event) => {
      const { backend, calls, dispatch, target, program, run } = programRig();

      dispatch(event);
      const before = calls.length;

      expect(catching(() => backend.runProgram(target, run()))).toBeInstanceOf(Error);
      expect(catching(() => backend.deleteProgram(program))).toBeInstanceOf(Error);
      expect(calls.length).toBe(before);
      expect(only(calls, 'deleteProgram')).toEqual([]);
    },
  );

  it('gives a program created afterwards a handle of its own that runs', () => {
    const { backend, dispatch, target, program, run } = programRig();
    dispatch('webglcontextlost');
    dispatch('webglcontextrestored');

    const again = backend.createProgram('fragment');
    backend.runProgram(target, run({ program: again }));

    expect(again.id).not.toBe(program.id);
    expect(catching(() => backend.runProgram(target, run()))).toBeInstanceOf(Error);
  });
});
