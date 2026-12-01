import type { EditPlan } from '@moviemaker/core';
import type { HostMessage } from './messages';

type Fields = Record<string, unknown>;

const isObject = (value: unknown): value is Fields => typeof value === 'object' && value !== null;

const isNonNegativeInteger = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;

const isPositiveInteger = (value: unknown): value is number =>
  isNonNegativeInteger(value) && value > 0;

// The plan comes from `core` in the same app, so only what the worker reads is checked (P3).
const isPlan = (value: unknown): value is EditPlan =>
  isObject(value) &&
  isObject(value.canvas) &&
  (value.canvas.background === 'black' || value.canvas.background === 'white') &&
  isNonNegativeInteger(value.duration) &&
  Array.isArray(value.visual);

/** `undefined`: not a message of the protocol. The plan and the canvas are kept as received (P2). */
export function parseHostMessage(data: unknown): HostMessage | undefined {
  if (!isObject(data)) return undefined;
  switch (data.type) {
    case 'init':
      return isObject(data.canvas) &&
        isPositiveInteger(data.width) &&
        isPositiveInteger(data.height)
        ? {
            type: 'init',
            canvas: data.canvas as unknown as OffscreenCanvas,
            width: data.width,
            height: data.height,
          }
        : undefined;
    case 'resize':
      return isPositiveInteger(data.width) && isPositiveInteger(data.height)
        ? { type: 'resize', width: data.width, height: data.height }
        : undefined;
    case 'plan':
      return isPlan(data.plan) ? { type: 'plan', plan: data.plan } : undefined;
    case 'render':
    case 'capture':
      return isNonNegativeInteger(data.requestId) && isNonNegativeInteger(data.t)
        ? { type: data.type, requestId: data.requestId, t: data.t }
        : undefined;
    case 'simulate-context-loss':
      return { type: 'simulate-context-loss' };
    default:
      return undefined;
  }
}

const MAX_RECEIVED_LENGTH = 64;

/** What an `invalid-message` diagnostic reports: the message's `type` when it is a string, else its `typeof`; cut to 64 UTF-16 code units (G2). */
export function describeReceived(data: unknown): string {
  if (isObject(data) && typeof data.type === 'string') {
    return data.type.slice(0, MAX_RECEIVED_LENGTH);
  }
  return typeof data;
}
