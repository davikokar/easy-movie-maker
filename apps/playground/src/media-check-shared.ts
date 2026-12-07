import { probeAsset } from '@moviemaker/media';
import type { MediaResult, ProbedAsset } from '@moviemaker/media';
import type { MediaAccess } from '@moviemaker/platform';
import { createBrowserMediaAccess } from '@moviemaker/platform/browser';

/** When the signal fires: never, before the probe starts, or on the probe's first read. */
export type AbortMode = 'none' | 'before' | 'during';

/** What the page tells the media check worker; plain data. */
export interface ProbeRequest {
  readonly location: string;
  readonly abort: AbortMode;
}

/** What a probe did, as plain data. */
export interface ProbeOutcome {
  readonly result: MediaResult<ProbedAsset>;
  readonly opens: number;
  readonly closes: number;
  readonly bytesRead: number;
}

export type ProbeReply = { readonly outcome: ProbeOutcome } | { readonly error: string };

/** Probes through the browser `MediaAccess` of the thread it runs on, counting what the probe opens, closes, and reads. */
export async function runProbe(request: ProbeRequest): Promise<ProbeOutcome> {
  const counts = { opens: 0, closes: 0, bytesRead: 0 };
  const controller = new AbortController();
  if (request.abort === 'before') controller.abort();

  const browserAccess = createBrowserMediaAccess();
  const access: MediaAccess = {
    async open(location, options) {
      const opened = await browserAccess.open(location, options);
      if (!opened.ok) return opened;
      counts.opens += 1;
      const reader = opened.value;
      let closed = false;
      return {
        ok: true,
        value: {
          size: reader.size,
          async read(start, end, readOptions) {
            if (request.abort === 'during') controller.abort();
            const result = await reader.read(start, end, readOptions);
            if (result.ok) counts.bytesRead += end - start;
            return result;
          },
          close() {
            if (!closed) counts.closes += 1;
            closed = true;
            reader.close();
          },
        },
      };
    },
  };

  const result = await probeAsset(access, request.location, { signal: controller.signal });
  return { result, ...counts };
}
