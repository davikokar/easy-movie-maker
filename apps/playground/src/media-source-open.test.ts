import { describe, expect, it } from 'vitest';
import type { FrameSourceDiagnostic, MediaFrameSource } from '@moviemaker/media';

import { openDisposableMediaSource, openMediaSource } from './media-source-open';

const source = {} as MediaFrameSource;
const access = { name: 'access' } as unknown as Parameters<
  Parameters<typeof openMediaSource>[1]
>[0];

describe('openMediaSource', () => {
  it('passes the probe’s decoder count and the access to the media source', async () => {
    const calls: unknown[][] = [];
    const created = await openMediaSource(
      Promise.resolve({ maxDecoders: 5 }),
      (...args) => {
        calls.push(args);
        return source;
      },
      access,
      () => undefined,
    );
    expect(created).toBe(source);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.[0]).toBe(access);
    expect(calls[0]?.[1]).toMatchObject({ maxDecoders: 5 });
  });

  it('creates nothing until the probe has answered', async () => {
    let answer: (value: { maxDecoders: number }) => void = () => undefined;
    let created = 0;
    const opened = openMediaSource(
      new Promise((resolve) => (answer = resolve)),
      () => {
        created += 1;
        return source;
      },
      access,
      () => undefined,
    );
    await Promise.resolve();
    expect(created).toBe(0);
    answer({ maxDecoders: 3 });
    await opened;
    expect(created).toBe(1);
  });

  it('hands the diagnostic callback to the media source', async () => {
    const seen: FrameSourceDiagnostic[] = [];
    let given: ((diagnostic: FrameSourceDiagnostic) => void) | undefined;
    await openMediaSource(
      Promise.resolve({ maxDecoders: 2 }),
      (_access, options) => {
        given = options?.onDiagnostic;
        return source;
      },
      access,
      (diagnostic) => seen.push(diagnostic),
    );
    const diagnostic = { code: 'x', assetId: 'a' } as unknown as FrameSourceDiagnostic;
    given?.(diagnostic);
    expect(seen).toEqual([diagnostic]);
  });

  it('rejects when the probe rejects, and creates nothing', async () => {
    let created = 0;
    await expect(
      openMediaSource(
        Promise.reject(new Error('probe failed')),
        () => {
          created += 1;
          return source;
        },
        access,
        () => undefined,
      ),
    ).rejects.toThrow('probe failed');
    expect(created).toBe(0);
  });
});

describe('openDisposableMediaSource', () => {
  const probe = () => {
    let answer: (value: { maxDecoders: number }) => void = () => undefined;
    let fail: (reason: Error) => void = () => undefined;
    const promise = new Promise<{ maxDecoders: number }>((resolve, reject) => {
      answer = resolve;
      fail = reject;
    });
    return { promise, answer, fail };
  };
  const logging = (log: string[]) => ({
    dispose: () => log.push('dispose'),
  });

  it('disposes, as soon as it exists, the source created after a dispose that came before the probe answered', async () => {
    const log: string[] = [];
    const made = logging(log) as unknown as MediaFrameSource;
    const pending = probe();
    const opened = openDisposableMediaSource(
      pending.promise,
      () => {
        log.push('create');
        return made;
      },
      access,
      () => undefined,
    );
    opened.dispose();
    await Promise.resolve();
    expect(log).toEqual([]);
    pending.answer({ maxDecoders: 2 });
    expect(await opened.ready).toBe(made);
    expect(log).toEqual(['create', 'dispose']);
    expect(opened.current()).toBe(made);
  });

  it('disposes the source it has already created, and creates no second one', async () => {
    const log: string[] = [];
    const opened = openDisposableMediaSource(
      Promise.resolve({ maxDecoders: 2 }),
      () => {
        log.push('create');
        return logging(log) as unknown as MediaFrameSource;
      },
      access,
      () => undefined,
    );
    await opened.ready;
    expect(log).toEqual(['create']);
    opened.dispose();
    expect(log).toEqual(['create', 'dispose']);
  });

  it('still gives the source created after an early dispose the probe’s decoder count and the access', async () => {
    const calls: unknown[][] = [];
    const pending = probe();
    const opened = openDisposableMediaSource(
      pending.promise,
      (...args) => {
        calls.push(args);
        return logging([]) as unknown as MediaFrameSource;
      },
      access,
      () => undefined,
    );
    expect(opened.current()).toBeUndefined();
    opened.dispose();
    pending.answer({ maxDecoders: 5 });
    await opened.ready;
    expect(calls).toHaveLength(1);
    expect(calls[0]?.[0]).toBe(access);
    expect(calls[0]?.[1]).toMatchObject({ maxDecoders: 5 });
  });

  it('creates nothing when the probe rejects after a dispose, and rejects', async () => {
    const log: string[] = [];
    const pending = probe();
    const opened = openDisposableMediaSource(
      pending.promise,
      () => {
        log.push('create');
        return logging(log) as unknown as MediaFrameSource;
      },
      access,
      () => undefined,
    );
    opened.dispose();
    pending.fail(new Error('probe failed'));
    await expect(opened.ready).rejects.toThrow('probe failed');
    expect(log).toEqual([]);
    expect(opened.current()).toBeUndefined();
  });
});
