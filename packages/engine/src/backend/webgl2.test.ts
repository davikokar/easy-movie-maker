import { afterEach, describe, expect, it, vi } from 'vitest';

import type { SourceFrame } from '../source/index';
import { createWebGL2Backend } from './index';
import type { RenderBackend } from './index';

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
];

interface FakeGlOptions {
  texImage2D?: () => void;
  framebufferTexture2D?: () => void;
  error?: number;
  framebufferStatus?: number;
}

// Records each call as `name:ids`; objects the backend creates are numbered `1`, `2`, ...
function makeFakeGl(options: FakeGlOptions = {}) {
  const calls: string[] = [];
  let nextId = 1;
  const made = (kind: string) => ({ kind, id: nextId++ });
  const idOf = (object: unknown) => (object as { id: number } | null)?.id ?? 'null';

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
    bindTexture: () => undefined,
    bindFramebuffer: () => undefined,
    pixelStorei: () => undefined,
    texParameteri: () => undefined,
  };
  CONSTANTS.forEach((name, index) => {
    gl[name] = 0x2000 + index;
  });
  return { gl, calls };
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
  const { gl, calls } = makeFakeGl(options);
  const canvas = { getContext: () => gl, addEventListener: () => undefined };
  const backend = createWebGL2Backend(canvas as unknown as OffscreenCanvas);
  if (backend === undefined) throw new Error('the fake canvas gave no backend');
  return { backend, calls };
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
