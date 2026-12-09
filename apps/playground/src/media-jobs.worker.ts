import { startMediaJobWorker } from '@moviemaker/media';
import type { MediaAccess } from '@moviemaker/platform';
import { createBrowserAppPaths, createBrowserMediaAccess } from '@moviemaker/platform/browser';

import { instrumentDecoding } from './decode-instrument';
import { STATS_REPLY, STATS_REQUEST, parseWorkerOptions } from './media-jobs-check-shared';
import type { JobsWorkerStats } from './media-jobs-check-shared';

// The worker creates its own platform parts: adapters never cross a message.
const options = parseWorkerOptions(self.name);
const readDelayMs = options.readDelayMs ?? 0;
const instrument = instrumentDecoding();

const opens: string[] = [];
let openReaders = 0;
let peakOpenReaders = 0;
let unhandledRejections = 0;
self.addEventListener('unhandledrejection', () => {
  unhandledRejections += 1;
});

const browserAccess = createBrowserMediaAccess();
const access: MediaAccess = {
  async open(location, openOptions) {
    opens.push(location);
    const opened = await browserAccess.open(location, openOptions);
    if (!opened.ok) return opened;
    openReaders += 1;
    peakOpenReaders = Math.max(peakOpenReaders, openReaders);
    const reader = opened.value;
    let closed = false;
    return {
      ok: true,
      value: {
        size: reader.size,
        async read(start, end, readOptions) {
          if (readDelayMs > 0) await new Promise((resolve) => setTimeout(resolve, readDelayMs));
          return reader.read(start, end, readOptions);
        },
        close() {
          if (!closed) openReaders -= 1;
          closed = true;
          reader.close();
        },
      },
    };
  },
};

// Registered before the job host's listener, which would answer an unknown message as invalid.
self.addEventListener('message', (event: MessageEvent<unknown>) => {
  const data = event.data as { type?: unknown } | null;
  if (typeof data !== 'object' || data === null || data.type !== STATS_REQUEST) return;
  event.stopImmediatePropagation();
  const { created, peak } = instrument.decoders();
  const audio = instrument.audioDecoders();
  const stats: JobsWorkerStats = {
    opens: [...opens],
    openReaders,
    peakOpenReaders,
    decodersCreated: created,
    peakDecoders: peak,
    audioDecodersCreated: audio.created,
    audioDecodersOpen: audio.live,
    unhandledRejections,
  };
  self.postMessage({ type: STATS_REPLY, stats });
});

startMediaJobWorker(self, {
  access,
  appPaths: createBrowserAppPaths(),
  ...(options.concurrency === undefined ? {} : { concurrency: options.concurrency }),
  ...(options.cacheBudgetBytes === undefined ? {} : { cacheBudgetBytes: options.cacheBudgetBytes }),
  ...(options.preparedAudioBudgetBytes === undefined
    ? {}
    : { preparedAudioBudgetBytes: options.preparedAudioBudgetBytes }),
});
