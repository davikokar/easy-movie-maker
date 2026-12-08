import { describe, expect, it } from 'vitest';
import type { FrameSourceDiagnostic, MediaFrameSource } from '@moviemaker/media';

import { openMediaSource } from './media-source-open';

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
