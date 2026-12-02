import type { EditPlan } from '@moviemaker/core';
import { describe, expect, it } from 'vitest';

import type { EngineDiagnostic, HostMessage, WorkerMessage } from './index';
import { describeReceived, parseHostMessage } from './parse';

const plan: EditPlan = {
  mode: 'preview',
  duration: 0,
  canvas: { aspect: { w: 16, h: 9 }, background: 'black' },
  visual: [],
  audio: [],
  diagnostics: [],
};
const canvas = { width: 300, height: 150 } as unknown as OffscreenCanvas;

const validHostMessages: [string, HostMessage][] = [
  ['init', { type: 'init', canvas, width: 640, height: 360 }],
  ['init at the largest safe size', { type: 'init', canvas, width: 2 ** 53 - 1, height: 1 }],
  ['resize', { type: 'resize', width: 1, height: 1 }],
  ['plan', { type: 'plan', plan }],
  [
    'plan with a white background',
    { type: 'plan', plan: { ...plan, canvas: { ...plan.canvas, background: 'white' } } },
  ],
  ['render', { type: 'render', requestId: 7, t: 1_500_000 }],
  ['render at zero', { type: 'render', requestId: 0, t: 0 }],
  ['render at the largest safe time', { type: 'render', requestId: 2 ** 53 - 1, t: 2 ** 53 - 1 }],
  ['simulate-context-loss', { type: 'simulate-context-loss' }],
  ['capture', { type: 'capture', requestId: 7, t: 1_500_000 }],
  ['capture at the largest safe time', { type: 'capture', requestId: 0, t: 2 ** 53 - 1 }],
];

const withField = (message: object, field: string, value: unknown) => ({
  ...message,
  [field]: value,
});
const withoutField = (message: object, field: string) => {
  const copy: Record<string, unknown> = { ...message };
  delete copy[field];
  return copy;
};
const badIntegers: [string, unknown][] = [
  ['a string', '5'],
  ['fractional', 1.5],
  ['negative', -1],
  ['unsafe', 2 ** 53],
  ['NaN', Number.NaN],
  ['infinite', Number.POSITIVE_INFINITY],
  ['null', null],
  ['an object', {}],
];

const render = { type: 'render', requestId: 1, t: 2 };
const capture = { type: 'capture', requestId: 1, t: 2 };
const resize = { type: 'resize', width: 640, height: 360 };
const init = { type: 'init', canvas, width: 640, height: 360 };
const planMessage = { type: 'plan', plan };

// Each integer field of a message: missing, and every bad value; a size field also may not be zero.
const integerCases = (message: { type: string }, fields: string[]): [string, unknown][] =>
  fields.flatMap((field) => {
    const bad =
      field === 'width' || field === 'height'
        ? [...badIntegers, ['zero', 0] as const]
        : badIntegers;
    return [
      [`${message.type} without ${field}`, withoutField(message, field)],
      ...bad.map(([kind, value]): [string, unknown] => [
        `${message.type} with ${field} ${kind}`,
        withField(message, field, value),
      ]),
    ];
  });

const invalidHostMessages: [string, unknown][] = [
  ['null', null],
  ['undefined', undefined],
  ['a string', 'render'],
  ['a number', 1],
  ['an array', []],
  ['an empty object', {}],
  ['an unknown type', { type: 'nope' }],
  ['a type that is not a string', { type: 1 }],
  ['a type in another letter case', { type: 'Render', requestId: 1, t: 2 }],
  ...integerCases(render, ['requestId', 't']),
  ...integerCases(capture, ['requestId', 't']),
  ...integerCases(resize, ['width', 'height']),
  ...integerCases(init, ['width', 'height']),
  ['init without a canvas', withoutField(init, 'canvas')],
  ['init with a null canvas', withField(init, 'canvas', null)],
  ['init with a string canvas', withField(init, 'canvas', 'canvas')],
  ['plan without a plan', withoutField(planMessage, 'plan')],
  ['plan with a null plan', withField(planMessage, 'plan', null)],
  ['plan with a string plan', withField(planMessage, 'plan', 'plan')],
  ['plan without a canvas', withField(planMessage, 'plan', withoutField(plan, 'canvas'))],
  ['plan with a null canvas', withField(planMessage, 'plan', withField(plan, 'canvas', null))],
  [
    'plan with a grey background',
    withField(
      planMessage,
      'plan',
      withField(plan, 'canvas', { aspect: plan.canvas.aspect, background: 'grey' }),
    ),
  ],
  [
    'plan with a canvas without a background',
    withField(planMessage, 'plan', withField(plan, 'canvas', { aspect: plan.canvas.aspect })),
  ],
  ['plan without a duration', withField(planMessage, 'plan', withoutField(plan, 'duration'))],
  [
    'plan with a negative duration',
    withField(planMessage, 'plan', withField(plan, 'duration', -1)),
  ],
  [
    'plan with a fractional duration',
    withField(planMessage, 'plan', withField(plan, 'duration', 0.5)),
  ],
  ['plan with a string duration', withField(planMessage, 'plan', withField(plan, 'duration', '0'))],
  ['plan without visual segments', withField(planMessage, 'plan', withoutField(plan, 'visual'))],
  [
    'plan with visual that is not an array',
    withField(planMessage, 'plan', withField(plan, 'visual', {})),
  ],
];

describe('parseHostMessage', () => {
  it.each(validHostMessages)('accepts %s as it is (P3)', (_label, message) => {
    expect(parseHostMessage(message)).toStrictEqual(message);
  });

  it.each(invalidHostMessages)('rejects %s (P3)', (_label, data) => {
    expect(parseHostMessage(data)).toBeUndefined();
  });

  it('ignores extra fields without passing them on', () => {
    const parsed = parseHostMessage({ ...resize, extra: 'x', requestId: 3 });

    expect(parsed).toStrictEqual(resize);
  });

  it('keeps the plan and the canvas as received, with no copy (P2)', () => {
    const parsedPlan = parseHostMessage({ type: 'plan', plan });
    const parsedInit = parseHostMessage({ type: 'init', canvas, width: 1, height: 1 });

    expect(parsedPlan?.type === 'plan' && parsedPlan.plan).toBe(plan);
    expect(parsedInit?.type === 'init' && parsedInit.canvas).toBe(canvas);
  });

  it('does not validate the plan deeper than the worker reads (P3)', () => {
    const shallow = { ...plan, visual: [{ anything: true }], audio: 'whatever' };

    expect(parseHostMessage({ type: 'plan', plan: shallow })).toStrictEqual({
      type: 'plan',
      plan: shallow,
    });
  });
  it('keeps a plan with transitions and Pan & Zoom as received, and it survives structuredClone', () => {
    const rectangle = { x: 0, y: 0, width: 1, height: 1 };
    const layer = {
      kind: 'photo',
      start: 0,
      end: 1,
      panZoom: { presetId: 'panzoom.zoom-in.center@1', from: rectangle, to: rectangle },
    };
    const rich = {
      ...plan,
      visual: [
        {
          start: 0,
          end: 1,
          layer,
          transition: {
            preset: { id: 'transition.blend.crossfade@1' },
            start: 0,
            end: 1,
            outgoing: { kind: 'background' },
          },
          captions: [],
        },
      ],
    } as unknown as EditPlan;

    const parsed = parseHostMessage({ type: 'plan', plan: rich });

    expect(parsed?.type === 'plan' && parsed.plan).toBe(rich);
    expect(structuredClone(rich)).toStrictEqual(rich);
  });
});

describe('describeReceived', () => {
  it.each([
    ['a type of 64 units', 64, 64],
    ['a type of 65 units', 65, 64],
    ['a type of 10 000 units', 10_000, 64],
    ['a short type', 5, 5],
  ])('echoes %s as at most 64 units (G2)', (_label, length, expected) => {
    const received = describeReceived({ type: 'x'.repeat(length) });

    expect(received).toBe('x'.repeat(expected));
  });

  it('cuts by UTF-16 code units, not by characters (G2)', () => {
    const received = describeReceived({ type: '😀'.repeat(40) });

    expect(received).toHaveLength(64);
  });

  it.each([
    ['a message with a type', { type: 'render', requestId: -1 }, 'render'],
    ['an unknown type', { type: 'nope' }, 'nope'],
    ['a type that is not a string', { type: 1 }, 'object'],
    ['null', null, 'object'],
    ['a string', 'render', 'string'],
    ['a number', 1, 'number'],
    ['undefined', undefined, 'undefined'],
    ['an array', [], 'object'],
  ])('reports %s as its type, else its typeof', (_label, data, expected) => {
    expect(describeReceived(data)).toBe(expected);
  });
});

describe('plain data (P1)', () => {
  const diagnostics: EngineDiagnostic[] = [
    { code: 'webgl2-unavailable', severity: 'error' },
    { code: 'context-lost', severity: 'warning' },
    { code: 'context-restored', severity: 'info' },
    { code: 'context-loss-unavailable', severity: 'info' },
    { code: 'invalid-message', severity: 'error', received: 'render' },
    { code: 'invalid-size', severity: 'error', width: 9000, height: 5, maximum: 8192 },
    { code: 'render-failed', severity: 'error', detail: 'boom' },
    { code: 'source-unavailable', severity: 'warning', assetId: 'a1', reason: 'none' },
    { code: 'source-unavailable', severity: 'warning', assetId: 'a1', reason: 'error' },
    { code: 'source-unavailable', severity: 'warning', assetId: 'a1', reason: 'invalid-frame' },
    ...(['unknown', 'invalid'] as const).flatMap((reason) =>
      (['transition', 'pan-zoom'] as const).map((slot): EngineDiagnostic => ({
        code: 'preset-unavailable',
        severity: 'warning',
        presetId: 'transition.blend.crossfade@1',
        slot,
        reason,
      })),
    ),
    ...(['compile', 'link'] as const).map((stage): EngineDiagnostic => ({
      code: 'preset-program-failed',
      severity: 'error',
      presetId: 'transition.blend.crossfade@1',
      stage,
      detail: 'ERROR: 0:7: syntax error',
    })),
  ];
  const workerMessages: WorkerMessage[] = [
    { type: 'ready', maxTextureSize: 8192, renderer: 'fake' },
    { type: 'frame-ready', requestId: 1, t: 0 },
    { type: 'frame-skipped', requestId: 1, t: 0, reason: 'not-initialised' },
    { type: 'frame-skipped', requestId: 1, t: 0, reason: 'no-plan' },
    { type: 'frame-skipped', requestId: 1, t: 0, reason: 'context-lost' },
    { type: 'frame-skipped', requestId: 1, t: 0, reason: 'error' },
    {
      type: 'frame-captured',
      requestId: 2,
      t: 5,
      width: 1,
      height: 2,
      pixels: new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]).buffer,
    },
    ...diagnostics.map((diagnostic): WorkerMessage => ({ type: 'diagnostic', diagnostic })),
  ];
  const hostMessages = validHostMessages.filter(([, message]) => message.type !== 'init');

  it.each(workerMessages.map((message) => [JSON.stringify(message), message] as const))(
    'a worker message survives structuredClone unchanged: %s',
    (_label, message) => {
      expect(structuredClone(message)).toStrictEqual(message);
    },
  );

  it.each(hostMessages)(
    'a host message survives structuredClone unchanged: %s',
    (_label, message) => {
      expect(structuredClone(message)).toStrictEqual(message);
    },
  );
});
