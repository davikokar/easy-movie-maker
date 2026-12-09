import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

import { closePage, openPlayground } from './playground';

interface AudioMeasurement {
  codec: string | null;
  canDecode: boolean;
  t0Micros: number | null;
  chunks: { timestampMicros: number; sampleRate: number; channels: number; frames: number }[];
  totalFrames: number;
  durationMicros: number;
  onsetFrame: number | null;
  onsetMs: number | null;
}

interface MediaHook {
  measureAudio(base64: string): Promise<AudioMeasurement>;
}

interface Host {
  moviemakerPlayground?: { media?: MediaHook };
}

const FIXTURE_FOLDER = resolve(import.meta.dirname, '../../../../packages/media/src/fixtures');

// Restated from the fixtures' `made` records: the rate and channels the generator was asked for.
const MEASURED = [
  { name: 'audio-aac', sampleRate: 44100, channels: 1 },
  { name: 'video-h264-aac', sampleRate: 48000, channels: 2 },
] as const;

function fixtureBase64(name: string): string {
  const text = readFileSync(resolve(FIXTURE_FOLDER, `${name}.fixture.ts`), 'utf8');
  const start = text.indexOf("'", text.indexOf('base64:')) + 1;
  return text.slice(start, text.indexOf("'", start));
}

let page: Page;

test.beforeAll(async ({ browser }) => {
  page = await openPlayground(browser);
  await page.waitForFunction(() => (globalThis as Host).moviemakerPlayground?.media !== undefined);
});

test.afterAll(async () => {
  await closePage(page as Page | undefined);
});

for (const { name, sampleRate, channels } of MEASURED) {
  test(`${name}: AudioSampleSink's first timestamp, chunks, frames, duration, and onset are measured`, async () => {
    const measurement = await page.evaluate(async (base64) => {
      const hook = (globalThis as Host).moviemakerPlayground?.media;
      if (hook === undefined) throw new Error('the playground has no media check');
      return hook.measureAudio(base64);
    }, fixtureBase64(name));

    test.info().annotations.push({
      type: `audio-measurement ${name}`,
      description: JSON.stringify({
        fixture: name,
        ...measurement,
        t0Ms: measurement.t0Micros === null ? null : measurement.t0Micros / 1000,
        durationMs: measurement.durationMicros / 1000,
      }),
    });

    expect(measurement.codec).toBe('mp4a.40.2');
    expect(measurement.canDecode).toBe(true);
    expect(measurement.chunks.length).toBeGreaterThan(0);
    expect(measurement.totalFrames).toBeGreaterThan(0);
    expect(measurement.totalFrames).toBe(
      measurement.chunks.reduce((sum, chunk) => sum + chunk.frames, 0),
    );
    expect(measurement.durationMicros).toBeGreaterThan(0);
    for (const chunk of measurement.chunks) {
      expect(chunk.frames).toBeGreaterThan(0);
      expect(chunk.sampleRate).toBe(sampleRate);
      expect(chunk.channels).toBe(channels);
    }
  });
}
