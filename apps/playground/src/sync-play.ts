import type { Micros } from '@moviemaker/core';
import type { EnginePort } from '@moviemaker/engine';

/** One animation frame at 60 Hz, in milliseconds. */
export const DEFAULT_FRAME_INTERVAL_MS = 16.7;
/** The sync pattern: a flash and a beep each second, each lasting 100 ms. */
export const FLASH_PERIOD_US: Micros = 1_000_000;
export const FLASH_LENGTH_US: Micros = 100_000;

export interface FlashRecord {
  readonly k: number;
  /** When beep k is heard: the instant the clock reads k s, in `performance.now()`'s milliseconds; null until it does. */
  readonly heardAt: number | null;
  /** When the first frame with a time in [k s, k s + 100 ms), posted while the clock ran, was answered; null until one is. */
  readonly answeredAt: number | null;
  /** `answeredAt` plus one animation-frame interval (when the frame is shown) minus `heardAt`; null until both are known. */
  readonly offsetMs: number | null;
}

export interface FlashLog {
  /** The clock read `t` while running at `instant`. */
  noteClock(instant: number, t: Micros): void;
  /** A frame of time `t` was answered at `at`, with the animation-frame interval estimated then. */
  noteAnswer(at: number, t: Micros, intervalMs: number): void;
  records(): readonly FlashRecord[];
}

interface FlashRow {
  heardAt: number | null;
  answeredAt: number | null;
  intervalMs: number;
}

/** Records flashes `ceil(from / 1 s)` to `count - 1` of a run that starts at `from`. */
export function createFlashLog(from: Micros, count: number): FlashLog {
  const first = Math.ceil(from / FLASH_PERIOD_US);
  const rows = new Map<number, FlashRow>();
  for (let k = first; k < count; k += 1) {
    rows.set(k, { heardAt: null, answeredAt: null, intervalMs: DEFAULT_FRAME_INTERVAL_MS });
  }
  let nextHeard = first;
  return {
    noteClock(instant, t) {
      // The clock runs at one microsecond per microsecond between two reads, so a crossing is found by going back.
      while (nextHeard < count && nextHeard * FLASH_PERIOD_US <= t) {
        rows.get(nextHeard)!.heardAt = instant - (t - nextHeard * FLASH_PERIOD_US) / 1000;
        nextHeard += 1;
      }
    },
    noteAnswer(at, t, intervalMs) {
      const k = Math.floor(t / FLASH_PERIOD_US);
      if (t - k * FLASH_PERIOD_US >= FLASH_LENGTH_US) return;
      const row = rows.get(k);
      if (row === undefined || row.answeredAt !== null) return;
      row.answeredAt = at;
      row.intervalMs = intervalMs;
    },
    records() {
      return [...rows].map(([k, row]) => ({
        k,
        heardAt: row.heardAt,
        answeredAt: row.answeredAt,
        offsetMs:
          row.heardAt === null || row.answeredAt === null
            ? null
            : row.answeredAt + row.intervalMs - row.heardAt,
      }));
    },
  };
}

/** The page's development command to the engine worker. */
export const RENDER_DELAY_MESSAGE = 'playground:render-delay';

export interface RenderDelayCommand {
  readonly type: typeof RENDER_DELAY_MESSAGE;
  readonly ms: number;
}

const isObjectWithType = (data: unknown): data is { readonly type: unknown } =>
  typeof data === 'object' && data !== null && 'type' in data;

export function isRenderDelayCommand(data: unknown): data is RenderDelayCommand {
  return (
    isObjectWithType(data) &&
    data.type === RENDER_DELAY_MESSAGE &&
    'ms' in data &&
    typeof data.ms === 'number' &&
    Number.isFinite(data.ms) &&
    data.ms >= 0
  );
}

const waitMs = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** A port that holds each `render` message for the delay a `RenderDelayCommand` set, before the engine sees it; every message behind a held one waits too, so the order is kept. */
export function withRenderDelay(port: EnginePort, wait = waitMs): EnginePort {
  let delayMs = 0;
  let held = 0;
  let queue: Promise<void> = Promise.resolve();
  return {
    postMessage: (message, options) => port.postMessage(message, options),
    addEventListener(type, listener) {
      port.addEventListener(type, (event) => {
        const { data } = event;
        if (isRenderDelayCommand(data)) {
          delayMs = data.ms;
          return;
        }
        const delay = isObjectWithType(data) && data.type === 'render' ? delayMs : 0;
        if (held === 0 && delay === 0) return listener(event);
        held += 1;
        queue = queue
          .then(() => (delay > 0 ? wait(delay) : undefined))
          .finally(() => {
            held -= 1;
            listener(event);
          });
      });
    },
  };
}
