import type { FrameSourceStats } from '@moviemaker/media';

/** The channel between the page and the engine worker; the engine's own protocol has no room for it. */
export const MEDIA_STATS_CHANNEL = 'moviemaker-media-source';

export interface MediaSourceReport {
  readonly stats: FrameSourceStats;
  /** Frames the media source gave the engine, and how many of them the engine closed. */
  readonly handedOut: number;
  readonly closed: number;
  /** One `code asset` line per diagnostic the media source reported. */
  readonly diagnostics: readonly string[];
}

export type MediaSourceCommand = 'stats' | 'dispose';

const isReport = (data: unknown): data is MediaSourceReport =>
  typeof data === 'object' && data !== null && 'stats' in data && 'handedOut' in data;

/** In the engine worker: answers `stats` and `dispose` (which disposes, then answers) until the worker ends. */
export function answerMediaSourceCommands(
  read: () => MediaSourceReport,
  dispose: () => void,
): void {
  const channel = new BroadcastChannel(MEDIA_STATS_CHANNEL);
  channel.addEventListener('message', (event: MessageEvent<unknown>) => {
    if (event.data === 'dispose') dispose();
    if (event.data === 'stats' || event.data === 'dispose') channel.postMessage(read());
  });
}

/** On the page: asks the engine worker and resolves with its first answer. */
export function askMediaSource(
  command: MediaSourceCommand,
  timeoutMs = 5_000,
): Promise<MediaSourceReport> {
  return new Promise((resolve, reject) => {
    const channel = new BroadcastChannel(MEDIA_STATS_CHANNEL);
    const timer = setTimeout(() => {
      channel.close();
      reject(new Error('the engine worker did not answer the media source'));
    }, timeoutMs);
    channel.addEventListener('message', (event: MessageEvent<unknown>) => {
      if (!isReport(event.data)) return;
      clearTimeout(timer);
      channel.close();
      resolve(event.data);
    });
    channel.postMessage(command);
  });
}
