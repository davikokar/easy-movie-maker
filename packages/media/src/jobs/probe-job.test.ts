import { afterEach, describe, expect, it, vi } from 'vitest';

import type { MediaAccess } from '@moviemaker/platform';
import { createFakeMediaAccess, createMemoryFiles } from '@moviemaker/platform/testing';

import { probeAsset } from '../probe-asset';
import { createJobScheduler } from './scheduler';
import type { SchedulerOutcome } from './scheduler';
import { createProbeJob, probeJobKey, submitProbeJob } from './probe-job';
import type { ProbeJobOutput } from './probe-job';

function be16(value: number): number[] {
  return [(value >> 8) & 0xff, value & 0xff];
}

/** A JPEG header (SOI, SOF0) followed by padding; enough for the probe. */
function jpeg(width: number, height: number): Uint8Array<ArrayBuffer> {
  const sof = [0xff, 0xc0, ...be16(11), 8, ...be16(height), ...be16(width), 1, 1, 0x11, 0];
  const bytes = new Uint8Array(2 + sof.length + 64);
  bytes.set([0xff, 0xd8, ...sof]);
  return bytes;
}

function countingAccess(files: Record<string, Uint8Array<ArrayBuffer>>, onOpen?: () => void) {
  const memory = createMemoryFiles();
  for (const [location, bytes] of Object.entries(files)) {
    memory.files.set(`memory:${location}`, { bytes, modified: 0 });
  }
  const inner = createFakeMediaAccess(memory);
  const spy = { opens: 0, closes: 0, reads: 0 };
  const access: MediaAccess = {
    async open(location, options) {
      spy.opens += 1;
      const opened = await inner.open(location, options);
      onOpen?.();
      if (!opened.ok) return opened;
      const reader = opened.value;
      return {
        ok: true,
        value: {
          size: reader.size,
          read: (start, end, readOptions) => {
            spy.reads += 1;
            return reader.read(start, end, readOptions);
          },
          close: () => {
            spy.closes += 1;
            reader.close();
          },
        },
      };
    },
  };
  return { access, spy };
}

async function outcomeOf(
  access: MediaAccess,
  location: string,
  environmentSupported?: () => boolean,
): Promise<SchedulerOutcome<ProbeJobOutput>> {
  const scheduler = createJobScheduler();
  try {
    const deps = environmentSupported ? { access, environmentSupported } : { access };
    return await submitProbeJob(scheduler, deps, { location }).outcome;
  } finally {
    scheduler.dispose();
  }
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('a probe job', () => {
  it('outputs the probe with its fingerprint, as probeAsset gives them', async () => {
    const { access } = countingAccess({ 'a.jpg': jpeg(640, 480) });
    const direct = await probeAsset(access, 'memory:a.jpg');
    const outcome = await outcomeOf(access, 'memory:a.jpg');

    if (outcome.status !== 'done' || !outcome.output.ok || !direct.ok) {
      throw new Error('expected a probe');
    }
    expect(outcome.output.value.fingerprint).toMatch(/^fp1-[0-9]+-[0-9a-f]{64}$/);
    expect(outcome.output.value).toEqual(direct.value);
    expect(outcome.output.value.media).toMatchObject({
      kind: 'photo',
      metadata: { width: 640, height: 480 },
    });
  });

  it('answers a probe that fails as a done outcome carrying the failure', async () => {
    const { access } = countingAccess({});
    const outcome = await outcomeOf(access, 'memory:missing.jpg');

    expect(outcome).toMatchObject({
      status: 'done',
      output: { ok: false, failure: { code: 'read-failed' } },
    });
  });

  it('closes the reader it opened', async () => {
    const { access, spy } = countingAccess({ 'a.jpg': jpeg(8, 8) });
    await outcomeOf(access, 'memory:a.jpg');

    expect(spy.opens).toBe(1);
    expect(spy.closes).toBe(1);
  });

  it('reports full progress when it is done', async () => {
    const { access } = countingAccess({ 'a.jpg': jpeg(8, 8) });
    const progress: number[] = [];
    const scheduler = createJobScheduler();
    const job = submitProbeJob(
      scheduler,
      { access },
      { location: 'memory:a.jpg' },
      {
        onProgress: (fraction) => progress.push(fraction),
      },
    );
    await job.outcome;
    scheduler.dispose();

    expect(progress.at(-1)).toBe(1);
  });
});

describe('a probe job without crypto.subtle', () => {
  it('fails as environment-unsupported before any read, when the environment says so', async () => {
    const { access, spy } = countingAccess({ 'a.jpg': jpeg(8, 8) });
    const outcome = await outcomeOf(access, 'memory:a.jpg', () => false);

    expect(outcome).toMatchObject({ status: 'failed', code: 'environment-unsupported' });
    expect(spy).toEqual({ opens: 0, closes: 0, reads: 0 });
  });

  it('checks the real global by default', async () => {
    vi.stubGlobal('crypto', {});
    const { access, spy } = countingAccess({ 'a.jpg': jpeg(8, 8) });
    const outcome = await outcomeOf(access, 'memory:a.jpg');

    expect(outcome).toMatchObject({ status: 'failed', code: 'environment-unsupported' });
    expect(spy).toEqual({ opens: 0, closes: 0, reads: 0 });
  });

  it('does not stop a thumbnail-style environment that has it', async () => {
    const { access } = countingAccess({ 'a.jpg': jpeg(8, 8) });

    expect((await outcomeOf(access, 'memory:a.jpg', () => true)).status).toBe('done');
  });
});

describe('probe job input and abort', () => {
  it('fails an empty location as invalid-input without opening anything', async () => {
    const { access, spy } = countingAccess({});

    expect(await outcomeOf(access, '')).toMatchObject({ status: 'failed', code: 'invalid-input' });
    expect(spy.opens).toBe(0);
  });

  it('stops when aborted after opening, and the reader is closed', async () => {
    const controller = new AbortController();
    const { access, spy } = countingAccess({ 'a.jpg': jpeg(8, 8) }, () => controller.abort());
    const job = createProbeJob({ access }, { location: 'memory:a.jpg' });

    await expect(job.run(controller.signal, () => undefined)).rejects.toMatchObject({
      code: 'aborted',
    });
    expect(spy.closes).toBe(spy.opens);
  });

  it('does not open when it starts aborted', async () => {
    const controller = new AbortController();
    controller.abort();
    const { access, spy } = countingAccess({ 'a.jpg': jpeg(8, 8) });
    const job = createProbeJob({ access }, { location: 'memory:a.jpg' });

    await expect(job.run(controller.signal, () => undefined)).rejects.toMatchObject({
      code: 'aborted',
    });
    expect(spy.opens).toBe(0);
  });

  it('shares one run between two submissions of one location', async () => {
    const { access, spy } = countingAccess({ 'a.jpg': jpeg(8, 8) });
    const scheduler = createJobScheduler();
    const first = submitProbeJob(scheduler, { access }, { location: 'memory:a.jpg' });
    const second = submitProbeJob(scheduler, { access }, { location: 'memory:a.jpg' });

    expect(await first.outcome).toEqual(await second.outcome);
    expect(spy.opens).toBe(1);
    scheduler.dispose();
  });

  it('runs a user probe before earlier background probes', async () => {
    const files = { 'a.jpg': jpeg(8, 8), 'b.jpg': jpeg(9, 9), 'c.jpg': jpeg(10, 10) };
    const opened: string[] = [];
    const { access: inner } = countingAccess(files);
    const access: MediaAccess = {
      open: (location, options) => {
        opened.push(location);
        return inner.open(location, options);
      },
    };
    const scheduler = createJobScheduler({ concurrency: 1 });
    let release: () => void = () => undefined;
    const blocker = scheduler.submit({
      run: () => new Promise<void>((resolve) => (release = resolve)),
    });
    const jobs = [
      submitProbeJob(
        scheduler,
        { access },
        { location: 'memory:a.jpg' },
        { priority: 'background' },
      ),
      submitProbeJob(
        scheduler,
        { access },
        { location: 'memory:b.jpg' },
        { priority: 'background' },
      ),
      submitProbeJob(scheduler, { access }, { location: 'memory:c.jpg' }, { priority: 'user' }),
    ];
    release();
    await Promise.all([blocker.outcome, ...jobs.map((job) => job.outcome)]);

    expect(opened).toEqual(['memory:c.jpg', 'memory:a.jpg', 'memory:b.jpg']);
    scheduler.dispose();
  });
});

describe('probeJobKey', () => {
  it('differs by location', () => {
    expect(probeJobKey({ location: 'a' })).not.toBe(probeJobKey({ location: 'b' }));
    expect(probeJobKey({ location: 'a' })).toBe(probeJobKey({ location: 'a' }));
  });
});
