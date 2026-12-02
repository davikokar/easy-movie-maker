import { describe, expect, it } from 'vitest';

import { PRESET_CATALOG, getPreset } from '../catalog/index';
import { PRESET_PROGRAMS } from './index';

const ALLOWED_UNIFORMS = new Set(['u_from', 'u_to', 'u_progress', 'u_resolution']);

// What a transition's shader must declare, read from its text.
const shaderProblems = (text: string): string[] => {
  const problems: string[] = [];
  if (text.split('\n')[0] !== '#version 300 es') problems.push('first line');
  if (!/^precision highp float;$/m.test(text)) problems.push('precision');
  if (!/^in vec2 v_uv;$/m.test(text)) problems.push('in v_uv');
  if (!/^out vec4 out_color;$/m.test(text)) problems.push('out out_color');
  if (/#extension/.test(text)) problems.push('extension');
  for (const [, , name] of text.matchAll(/^\s*uniform\s+(\w+)\s+(\w+)\s*;/gm)) {
    if (!ALLOWED_UNIFORMS.has(name ?? '')) problems.push(`uniform ${name}`);
  }
  if (/\buniform\b[^;]*,/.test(text)) problems.push('uniform list');
  return problems;
};

const notPlainData = (value: unknown, path = '$'): string[] => {
  if (typeof value === 'string' || typeof value === 'boolean') return [];
  if (typeof value === 'number') {
    return Number.isFinite(value) && !Object.is(value, -0) ? [] : [path];
  }
  if (Array.isArray(value)) {
    return value.flatMap((item, index) => notPlainData(item, `${path}[${index}]`));
  }
  if (typeof value === 'object' && value !== null) {
    if (Object.getPrototypeOf(value) !== Object.prototype) return [path];
    return Object.entries(value).flatMap(([key, child]) => notPlainData(child, `${path}.${key}`));
  }
  return [path];
};

const notFrozen = (value: unknown, path = '$'): string[] => {
  if (typeof value !== 'object' || value === null) return [];
  const own = Object.isFrozen(value) ? [] : [path];
  return [
    ...own,
    ...Object.entries(value).flatMap(([key, child]) => notFrozen(child, `${path}.${key}`)),
  ];
};

const sha256 = async (text: string): Promise<string> => {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
};

const GOOD = [
  '#version 300 es',
  'precision highp float;',
  'in vec2 v_uv;',
  'out vec4 out_color;',
  'uniform sampler2D u_from;',
  'void main() {}',
].join('\n');

describe('the shader checker finds what it is meant to find', () => {
  it('accepts a shader of the interface', () => {
    expect(shaderProblems(GOOD)).toEqual([]);
  });

  it.each([
    ['a blank first line', `\n${GOOD}`, ['first line']],
    ['another version', GOOD.replace('300 es', '100'), ['first line']],
    ['no precision', GOOD.replace('precision highp float;\n', ''), ['precision']],
    ['no v_uv', GOOD.replace('in vec2 v_uv;\n', ''), ['in v_uv']],
    ['no out_color', GOOD.replace('out vec4 out_color;\n', ''), ['out out_color']],
    ['an extension', `${GOOD}\n#extension GL_OES_x : enable`, ['extension']],
    ['an unlisted uniform', `${GOOD}\nuniform float u_time;`, ['uniform u_time']],
    ['a uniform list', `${GOOD}\nuniform float u_progress, u_time;`, ['uniform list']],
  ])('flags %s', (_label, text, expected) => {
    expect(shaderProblems(text)).toEqual(expected);
  });
});

describe('the program map (PR1)', () => {
  it('has exactly the catalog IDs, each of its entry kind', () => {
    const programs = Object.entries(PRESET_PROGRAMS).map(([id, program]) => [id, program.kind]);
    const entries = PRESET_CATALOG.map((preset) => [preset.id, preset.kind]);

    expect(programs).toEqual(entries);
  });

  it('does not answer for a name of Object.prototype', () => {
    expect(Object.hasOwn(PRESET_PROGRAMS, 'toString')).toBe(false);
    expect(Object.hasOwn(PRESET_PROGRAMS, 'transition.blend.crossfade@1')).toBe(true);
  });

  it('is plain data and deeply frozen', () => {
    expect(notPlainData(PRESET_PROGRAMS)).toEqual([]);
    expect(notFrozen(PRESET_PROGRAMS)).toEqual([]);
  });
});

describe('the crossfade (PR2, PR3)', () => {
  const program = PRESET_PROGRAMS['transition.blend.crossfade@1'];

  it('is a shader that meets the interface of a transition', () => {
    expect(program?.kind).toBe('shader');
    expect(shaderProblems(program?.kind === 'shader' ? program.fragment : '')).toEqual([]);
  });

  it('mixes the sRGB values of the two pictures linearly by the progress', () => {
    const fragment = program?.kind === 'shader' ? program.fragment : '';

    expect(fragment).toContain(
      'out_color = mix(texture(u_from, v_uv), texture(u_to, v_uv), u_progress);',
    );
  });
});

describe('Zoom In — Center (PR4)', () => {
  it('moves linearly from the start rectangle to the end one', () => {
    expect(PRESET_PROGRAMS['panzoom.zoom-in.center@1']).toStrictEqual({
      kind: 'transform',
      easing: 'linear',
    });
  });
});

describe('the lock of released presets (CA6)', () => {
  // A changed program or framing needs a new ID with the next version; never edit this table.
  const locks = [
    [
      'transition.blend.crossfade@1',
      '4c67697f94695d0a782f2259dfbc45c10d358cce9bae4eea598d8c4820d97fa2',
    ],
    [
      'panzoom.zoom-in.center@1',
      'a66a7e6984db9cca593e4ce6323f92ad90ecb1bd549319751ccac421c9b70f9c',
    ],
  ] as const;

  it('lists every catalog ID', () => {
    expect(locks.map(([id]) => id)).toEqual(PRESET_CATALOG.map((preset) => preset.id));
  });

  it.each(locks)('%s keeps its program and framing', async (id, hash) => {
    const text = JSON.stringify({
      program: PRESET_PROGRAMS[id],
      framing: getPreset(id)?.framing,
    });

    expect(await sha256(text)).toBe(hash);
  });
});
