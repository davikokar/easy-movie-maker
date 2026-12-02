import type { PresetProgram } from './types';

const CROSSFADE = [
  '#version 300 es',
  'precision highp float;',
  'in vec2 v_uv;',
  'out vec4 out_color;',
  'uniform sampler2D u_from;',
  'uniform sampler2D u_to;',
  'uniform float u_progress;',
  'void main() {',
  '  out_color = mix(texture(u_from, v_uv), texture(u_to, v_uv), u_progress);',
  '}',
  '',
].join('\n');

/** Keyed by the catalog's IDs; look an ID up with `Object.hasOwn`, since it may be `toString`. */
export const PRESET_PROGRAMS: Readonly<Record<string, PresetProgram>> = Object.freeze({
  'transition.blend.crossfade@1': Object.freeze({ kind: 'shader', fragment: CROSSFADE }),
  'panzoom.zoom-in.center@1': Object.freeze({ kind: 'transform', easing: 'linear' }),
});
