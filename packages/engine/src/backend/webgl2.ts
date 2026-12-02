import { frameSize } from '../source/index';
import type { SourceFrame } from '../source/index';
import { ProgramError } from './backend';
import type {
  BackendProgram,
  BackendTarget,
  BackendTexture,
  ImageDraw,
  ProgramRun,
  RenderBackend,
  Rgba,
} from './backend';

interface GlObjects {
  readonly texture: WebGLTexture;
  readonly framebuffer: WebGLFramebuffer;
}

// B8: the engine's own draw, not a preset (ADR-0007); the matrix rows are `ImageMatrix`'s (a, c, e) and (b, d, f).
const VERTEX_SHADER = `#version 300 es
layout(location = 0) in vec2 a_unit;
uniform vec3 u_s;
uniform vec3 u_t;
out vec2 v_texcoord;
void main() {
  vec3 unit = vec3(a_unit, 1.0);
  v_texcoord = vec2(dot(u_s, unit), dot(u_t, unit));
  gl_Position = vec4(a_unit * 2.0 - 1.0, 0.0, 1.0);
}`;

const FRAGMENT_SHADER = `#version 300 es
precision highp float;
uniform sampler2D u_image;
in vec2 v_texcoord;
out vec4 out_color;
void main() {
  out_color = texture(u_image, v_texcoord);
}`;

// B12: the vertex shader of every program run; `v_uv` is the position in the unit square over the viewport.
const PROGRAM_VERTEX_SHADER = `#version 300 es
layout(location = 0) in vec2 a_unit;
out vec2 v_uv;
void main() {
  v_uv = a_unit;
  gl_Position = vec4(a_unit * 2.0 - 1.0, 0.0, 1.0);
}`;

const MAX_PROGRAM_INPUTS = 8;

interface DrawProgram {
  readonly program: WebGLProgram;
  readonly s: WebGLUniformLocation | null;
  readonly t: WebGLUniformLocation | null;
}

interface ProgramObjects {
  readonly program: WebGLProgram;
  readonly locations: ReadonlyMap<string, WebGLUniformLocation>;
}

interface Quad {
  readonly vertexArray: WebGLVertexArrayObject;
  readonly buffer: WebGLBuffer;
}

// WebGL2 only, no WebGL1 fallback (B2); `undefined` when the browser has no WebGL2 context.
export function createWebGL2Backend(canvas: OffscreenCanvas): RenderBackend | undefined {
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    preserveDrawingBuffer: false,
  });
  if (gl === null) return undefined;

  // Browsers differ on what lies behind a handle once the context is lost, so the maps live here only.
  const objects = new WeakMap<BackendTarget, GlObjects>();
  const glObjectsOf = (target: BackendTarget): GlObjects => {
    const found = objects.get(target);
    if (found === undefined) throw new Error('the target was not created by this backend');
    return found;
  };

  const textures = new WeakMap<BackendTexture, WebGLTexture>();
  const textureOf = (image: BackendTarget | BackendTexture): WebGLTexture => {
    const found = objects.get(image)?.texture ?? textures.get(image);
    if (found === undefined) throw new Error('the image was not created by this backend');
    return found;
  };

  let loseContextExtension: WEBGL_lose_context | null = null;

  // B13: on any failure every shader and the program are deleted; on success the shaders go once linked.
  const linkProgram = (vertexSource: string, fragmentSource: string): WebGLProgram => {
    const program = gl.createProgram();
    const shaders: WebGLShader[] = [];
    try {
      for (const [type, source] of [
        [gl.VERTEX_SHADER, vertexSource],
        [gl.FRAGMENT_SHADER, fragmentSource],
      ] as const) {
        const shader = gl.createShader(type)!;
        shaders.push(shader);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
          throw new ProgramError('compile', gl.getShaderInfoLog(shader) ?? '');
        }
        gl.attachShader(program, shader);
      }
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        throw new ProgramError('link', gl.getProgramInfoLog(program) ?? '');
      }
    } catch (cause) {
      gl.deleteProgram(program);
      for (const shader of shaders) gl.deleteShader(shader);
      throw cause;
    }
    for (const shader of shaders) {
      gl.detachShader(program, shader);
      gl.deleteShader(shader);
    }
    return program;
  };

  // K4, B15: created on first use and again after a loss, since the context owned them.
  let drawProgram: DrawProgram | undefined;
  let quad: Quad | undefined;
  let nextProgramId = 1;
  const programs = new Map<number, ProgramObjects>();
  const ensureQuad = (): Quad => {
    if (quad !== undefined) return quad;
    const vertexArray = gl.createVertexArray();
    const buffer = gl.createBuffer();
    gl.bindVertexArray(vertexArray);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    quad = { vertexArray, buffer };
    return quad;
  };
  const ensureDrawProgram = (): DrawProgram => {
    if (drawProgram !== undefined) return drawProgram;
    const program = linkProgram(VERTEX_SHADER, FRAGMENT_SHADER);
    drawProgram = {
      program,
      s: gl.getUniformLocation(program, 'u_s'),
      t: gl.getUniformLocation(program, 'u_t'),
    };
    return drawProgram;
  };
  const programObjectsOf = (handle: BackendProgram): ProgramObjects => {
    const found = programs.get(handle.id);
    if (found === undefined) throw new Error('the program is unknown to this backend or was lost');
    return found;
  };
  const forgetGlObjects = () => {
    drawProgram = undefined;
    quad = undefined;
    programs.clear();
  };
  canvas.addEventListener('webglcontextlost', forgetGlObjects);
  canvas.addEventListener('webglcontextrestored', forgetGlObjects);

  // A canvas's memory is freed by shrinking it, since nothing else lets go of it early.
  const release = (scratch: OffscreenCanvas): void => {
    scratch.width = 0;
    scratch.height = 0;
  };
  // B7: a synchronous downscale, so the frame is uploaded and closed with no await between.
  const downscaled = (frame: SourceFrame, width: number, height: number): OffscreenCanvas => {
    const scratch = new OffscreenCanvas(width, height);
    try {
      const context = scratch.getContext('2d');
      if (context === null) throw new Error('no 2d context to downscale a frame');
      context.imageSmoothingQuality = 'high';
      context.drawImage(frame, 0, 0, width, height);
      return scratch;
    } catch (cause) {
      release(scratch);
      throw cause;
    }
  };

  const viewport = gl.getParameter(gl.MAX_VIEWPORT_DIMS) as Int32Array;
  const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
  const renderer = String(
    gl.getParameter(debugInfo ? debugInfo.UNMASKED_RENDERER_WEBGL : gl.RENDERER),
  );

  return {
    limits: {
      maxTextureSize: gl.getParameter(gl.MAX_TEXTURE_SIZE) as number,
      maxViewportWidth: viewport[0] ?? 0,
      maxViewportHeight: viewport[1] ?? 0,
    },
    renderer,

    createTarget(width: number, height: number): BackendTarget {
      const texture = gl.createTexture();
      const framebuffer = gl.createFramebuffer();
      try {
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA8,
          width,
          height,
          0,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          null,
        );
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
        const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        if (status !== gl.FRAMEBUFFER_COMPLETE) {
          throw new Error(`incomplete framebuffer (status 0x${status.toString(16)})`);
        }
      } catch (cause) {
        gl.deleteFramebuffer(framebuffer);
        gl.deleteTexture(texture);
        throw cause;
      }
      const target: BackendTarget = { width, height };
      objects.set(target, { texture, framebuffer });
      return target;
    },

    deleteTarget(target: BackendTarget): void {
      const { texture, framebuffer } = glObjectsOf(target);
      gl.deleteFramebuffer(framebuffer);
      gl.deleteTexture(texture);
      objects.delete(target);
    },

    clear(target: BackendTarget, color: Rgba): void {
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, glObjectsOf(target).framebuffer);
      gl.viewport(0, 0, target.width, target.height);
      gl.clearColor(color.red, color.green, color.blue, color.alpha);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
    },

    createTexture(frame: SourceFrame, width: number, height: number): BackendTexture {
      const size = frameSize(frame);
      const needsDownscale = size.width !== width || size.height !== height;
      const scratch = needsDownscale ? downscaled(frame, width, height) : undefined;
      const texture = gl.createTexture();
      try {
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.BROWSER_DEFAULT_WEBGL);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, scratch ?? frame);
        const error = gl.getError();
        if (error !== gl.NO_ERROR) {
          throw new Error(`texture upload failed (error 0x${error.toString(16)})`);
        }
      } catch (cause) {
        gl.deleteTexture(texture);
        throw cause;
      } finally {
        if (scratch !== undefined) release(scratch);
      }
      const handle: BackendTexture = { width, height };
      textures.set(handle, texture);
      return handle;
    },

    deleteTexture(texture: BackendTexture): void {
      const handle = textures.get(texture);
      if (handle === undefined) throw new Error('the texture was not created by this backend');
      gl.deleteTexture(handle);
      textures.delete(texture);
    },

    draw(target: BackendTarget, draw: ImageDraw): void {
      const { program, s, t } = ensureDrawProgram();
      const { vertexArray } = ensureQuad();
      const { x, y, width, height } = draw.destination;
      const [a, b, c, d, e, f] = draw.matrix;
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, glObjectsOf(target).framebuffer);
      gl.viewport(x, y, width, height);
      gl.useProgram(program);
      gl.bindVertexArray(vertexArray);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, textureOf(draw.image));
      const filter = draw.filter === 'nearest' ? gl.NEAREST : gl.LINEAR;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
      gl.uniform3f(s, a, c, e);
      gl.uniform3f(t, b, d, f);
      if (draw.blend) {
        gl.enable(gl.BLEND);
        gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
      }
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.disable(gl.BLEND);
      gl.bindVertexArray(null);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
    },

    createProgram(fragment: string): BackendProgram {
      const program = linkProgram(PROGRAM_VERTEX_SHADER, fragment);
      const locations = new Map<string, WebGLUniformLocation>();
      const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) as number;
      for (let index = 0; index < count; index++) {
        const info = gl.getActiveUniform(program, index);
        const location = info === null ? null : gl.getUniformLocation(program, info.name);
        if (info !== null && location !== null) {
          locations.set(info.name.replace(/\[0\]$/, ''), location);
        }
      }
      const handle: BackendProgram = { id: nextProgramId++ };
      programs.set(handle.id, { program, locations });
      return handle;
    },

    deleteProgram(handle: BackendProgram): void {
      gl.deleteProgram(programObjectsOf(handle).program);
      programs.delete(handle.id);
    },

    runProgram(target: BackendTarget, run: ProgramRun): void {
      const { program, locations } = programObjectsOf(run.program);
      if (run.inputs.length > MAX_PROGRAM_INPUTS) {
        throw new Error(`a program takes at most ${MAX_PROGRAM_INPUTS} inputs`);
      }
      if (run.inputs.some((input) => input.image === target)) {
        throw new Error('a program cannot read the target it writes');
      }
      const inputTextures = run.inputs.map((input) => textureOf(input.image));
      const { framebuffer } = glObjectsOf(target);
      const { x, y, width, height } = run.destination;
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, framebuffer);
      gl.viewport(x, y, width, height);
      gl.useProgram(program);
      gl.bindVertexArray(ensureQuad().vertexArray);
      run.inputs.forEach((input, unit) => {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, inputTextures[unit]!);
        const filter = input.filter === 'nearest' ? gl.NEAREST : gl.LINEAR;
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
        const sampler = locations.get(input.uniform);
        if (sampler !== undefined) gl.uniform1i(sampler, unit);
      });
      for (const [name, value] of Object.entries(run.uniforms)) {
        const location = locations.get(name);
        if (location === undefined) continue;
        if (typeof value === 'number') gl.uniform1f(location, value);
        else gl.uniform2f(location, value[0], value[1]);
      }
      gl.disable(gl.BLEND);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      for (let unit = run.inputs.length - 1; unit >= 0; unit--) {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, null);
      }
      gl.useProgram(null);
      gl.bindVertexArray(null);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
    },

    readPixels(target: BackendTarget): Uint8Array {
      const { width, height } = target;
      const rows = new Uint8Array(width * height * 4);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, glObjectsOf(target).framebuffer);
      gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, rows);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
      // The framebuffer's first row is the bottom of the picture; the caller wants the top first.
      const stride = width * 4;
      const topDown = new Uint8Array(rows.length);
      for (let row = 0; row < height; row++) {
        topDown.set(
          rows.subarray((height - 1 - row) * stride, (height - row) * stride),
          row * stride,
        );
      }
      return topDown;
    },

    present(target: BackendTarget): void {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, glObjectsOf(target).framebuffer);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
      const { width, height } = target;
      gl.blitFramebuffer(0, 0, width, height, 0, 0, width, height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
    },

    setCanvasSize(width: number, height: number): void {
      canvas.width = width;
      canvas.height = height;
    },

    isContextLost: () => gl.isContextLost(),

    onContextLost(listener): void {
      canvas.addEventListener('webglcontextlost', listener);
    },

    onContextRestored(listener): void {
      canvas.addEventListener('webglcontextrestored', () => listener());
    },

    // Kept from the call that lost the context: a lost context may answer null to getExtension.
    loseContext(): boolean {
      const extension = gl.getExtension('WEBGL_lose_context');
      if (extension === null) return false;
      loseContextExtension = extension;
      extension.loseContext();
      return true;
    },

    restoreContext(): void {
      loseContextExtension?.restoreContext();
    },
  };
}
