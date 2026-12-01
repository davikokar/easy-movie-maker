import type { BackendTarget, RenderBackend, Rgba } from './backend';

interface GlObjects {
  readonly texture: WebGLTexture;
  readonly framebuffer: WebGLFramebuffer;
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

  let loseContextExtension: WEBGL_lose_context | null = null;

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
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
      const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      if (status !== gl.FRAMEBUFFER_COMPLETE) {
        gl.deleteFramebuffer(framebuffer);
        gl.deleteTexture(texture);
        throw new Error(`incomplete framebuffer (status 0x${status.toString(16)})`);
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
