export type PresetProgram =
  /** A whole GLSL ES 3.00 shader: `#version 300 es` first, `in v_uv`, `out out_color`, and no uniform but `u_from`, `u_to`, `u_progress`, `u_resolution`. */
  | { readonly kind: 'shader'; readonly fragment: string }
  /** Pan & Zoom: how `from` becomes `to`. */
  | { readonly kind: 'transform'; readonly easing: 'linear' };
