import { createBrowserAppPaths } from '@moviemaker/platform/browser';

import { runProbe } from './media-check-shared';
import type { ProbeOutcome, ProbeReply, ProbeRequest } from './media-check-shared';
import { checkVideoTurn } from './media-fixtures/rotation-check';
import type { TurnReport } from './media-fixtures/rotation-check';

export type ProbeWhere = 'page' | 'worker';

/** What the Chrome specs call on the page. */
export interface MediaHook {
  /** Writes the bytes, then `paddedTo - bytes.length` more of the padding pattern, to the data store; resolves the location. */
  storeMedia(name: string, base64: string, paddedTo?: number): Promise<string>;
  probeMedia(request: ProbeRequest, where: ProbeWhere): Promise<ProbeOutcome>;
  checkVideoTurn(base64: string, rotation: number): Promise<TurnReport>;
  /** Whether Chrome says it can decode `codec` at this size. */
  canDecode(codec: string, width: number, height: number): Promise<boolean>;
}

const store = () => createBrowserAppPaths().store('data');

const fromBase64 = (base64: string): Uint8Array<ArrayBuffer> =>
  Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));

/** Byte `index` of the padding after a file's own bytes; the specs restate this formula. */
const paddingByte = (index: number): number => (index * 31 + (index >>> 13)) & 0xff;

async function storeMedia(name: string, base64: string, paddedTo?: number): Promise<string> {
  const bytes = fromBase64(base64);
  const length = Math.max(bytes.length, paddedTo ?? 0);
  const padded = new Uint8Array(length);
  padded.set(bytes);
  for (let index = bytes.length; index < length; index += 1) padded[index] = paddingByte(index);

  const target = store();
  const writer = await target.create(name);
  if (!writer.ok) throw new Error(`create ${name}: ${writer.failure.code}`);
  const written = await writer.value.write(0, padded);
  if (!written.ok) throw new Error(`write ${name}: ${written.failure.code}`);
  const closed = await writer.value.close();
  if (!closed.ok) throw new Error(`close ${name}: ${closed.failure.code}`);
  return target.location(name);
}

function probeInWorker(request: ProbeRequest): Promise<ProbeOutcome> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./media-check.worker.ts', import.meta.url), {
      type: 'module',
    });
    worker.addEventListener('message', (event: MessageEvent<ProbeReply>) => {
      worker.terminate();
      if ('error' in event.data) reject(new Error(`the probe worker failed: ${event.data.error}`));
      else resolve(event.data.outcome);
    });
    worker.addEventListener('error', (event) => {
      worker.terminate();
      reject(new Error(`the probe worker failed to run: ${event.message}`));
    });
    worker.postMessage(request);
  });
}

async function canDecode(codec: string, width: number, height: number): Promise<boolean> {
  if (typeof VideoDecoder === 'undefined') return false;
  const support = await VideoDecoder.isConfigSupported({
    codec,
    codedWidth: width,
    codedHeight: height,
  });
  return support.supported === true;
}

export function installMediaHook(): void {
  const host = globalThis as { moviemakerPlayground?: object };
  const media: MediaHook = {
    storeMedia,
    probeMedia: (request, where) => (where === 'page' ? runProbe(request) : probeInWorker(request)),
    checkVideoTurn: (base64, rotation) => checkVideoTurn(fromBase64(base64), rotation),
    canDecode,
  };
  host.moviemakerPlayground = { ...host.moviemakerPlayground, media };
}
