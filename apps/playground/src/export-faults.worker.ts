import { startExportWorker } from '@moviemaker/app-state';
import type { PreparedAudio, PreparedAudioSource } from '@moviemaker/audio';
import type { FrameSource } from '@moviemaker/engine';
import {
  DEFAULT_MAX_DECODERS,
  createMediaFrameSource,
  createPreparedAudioSource,
} from '@moviemaker/media';
import { createBrowserAppPaths, createBrowserMediaAccess } from '@moviemaker/platform/browser';

// The export hook starts this file instead of `export.worker.ts` and passes the faults as JSON in the worker's `name`,
// so the protocol has no test message. Requests and reads count from 1, over the whole export.
export interface ExportWorkerFaults {
  readonly frame?: { readonly request: number; readonly how: 'none' | 'throw' | 'hang' };
  readonly sound?: { readonly read: number; readonly how: 'not-prepared' | 'io-error' | 'hang' };
}

const LONGEST_TIMER_MS = 2_147_483_647; // WP11: the worker's frame source has no limit of its own
const never = <T>(): Promise<T> => new Promise<T>(() => undefined);

const faults = JSON.parse(self.name) as ExportWorkerFaults;
const access = createBrowserMediaAccess();
const appPaths = createBrowserAppPaths();

const media = createMediaFrameSource(access, {
  maxDecoders: DEFAULT_MAX_DECODERS,
  tuning: { requestTimeoutMs: LONGEST_TIMER_MS },
});
let requests = 0;
const frameSource: FrameSource = {
  frame: (request) => {
    requests += 1;
    const fault = faults.frame;
    if (fault === undefined || fault.request !== requests) return media.frame(request);
    if (fault.how === 'none') return Promise.resolve(undefined);
    if (fault.how === 'throw') return Promise.reject(new Error('the hook made this picture fail'));
    return never();
  },
};

let reads = 0;
const real = createPreparedAudioSource({ access, appPaths });
const soundSource: PreparedAudioSource = {
  async open(fingerprint, options) {
    const opened = await real.open(fingerprint, options);
    if (!opened.ok) return opened;
    const audio: PreparedAudio = {
      sampleRate: opened.value.sampleRate,
      channels: opened.value.channels,
      frames: opened.value.frames,
      read: (start, into, readOptions) => {
        reads += 1;
        const fault = faults.sound;
        if (fault === undefined || fault.read !== reads) {
          return opened.value.read(start, into, readOptions);
        }
        if (fault.how === 'hang') return never();
        return Promise.resolve({
          ok: false,
          failure: { code: fault.how, message: 'the hook made this read fail' },
        });
      },
      close: () => opened.value.close(),
    };
    return { ok: true, value: audio };
  },
};

startExportWorker(self, { access, appPaths, frameSource, soundSource });
