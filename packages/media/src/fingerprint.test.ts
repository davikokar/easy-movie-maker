import { addAssets, validateProject } from '@moviemaker/core';
import type { NewAsset, Project } from '@moviemaker/core';
import { checkRange, PlatformUsageError } from '@moviemaker/platform';
import type {
  MediaAccess,
  MediaReader,
  PlatformFailure,
  PlatformResult,
} from '@moviemaker/platform';
import { mediaAccessContract, runContractSuite } from '@moviemaker/platform/testing';
import { describe, expect, it, vi } from 'vitest';

import { FINGERPRINT_SAMPLE_BYTES, fingerprintReader, sampledRanges } from './fingerprint';
import type { MediaFailure, MediaResult } from './index';

const C = 1_048_576;
const GIB = 1_073_741_824;

type Range = readonly [number, number];

interface VirtualFile {
  readonly size: number;
  byteAt(index: number): number;
}

interface VirtualOptions {
  /** Reads issued together settle together, in the opposite order. */
  readonly reverseOrder?: boolean;
  /** A failure to answer instead of the bytes of a range. */
  readonly failRead?: (start: number, end: number) => PlatformFailure | undefined;
}

function failure(code: PlatformFailure['code'], message: string): PlatformResult<never> {
  return { ok: false, failure: { code, message } };
}

/** A file whose byte `i` is `(31·i + (i >>> 13)) mod 256`, so nothing is stored. */
function patternFile(size: number): VirtualFile {
  return { size, byteAt: (index) => (31 * index + (index >>> 13)) % 256 };
}

function zeroFile(size: number): VirtualFile {
  return { size, byteAt: () => 0 };
}

function bytesFile(bytes: Uint8Array): VirtualFile {
  return { size: bytes.length, byteAt: (index) => bytes[index] ?? 0 };
}

/** A `MediaAccess` over files that exist only as a size and a byte function. */
function createVirtualAccess(options: VirtualOptions = {}) {
  const files = new Map<string, VirtualFile>();
  const reads: Range[] = [];
  const settledStarts: number[] = [];
  const held: (() => void)[] = [];
  let taken = 0;

  function settle(): Promise<void> {
    if (!options.reverseOrder) return Promise.resolve();
    return new Promise((release) => {
      held.push(release);
      if (held.length === 1) {
        setTimeout(() => {
          for (const hold of held.splice(0).reverse()) hold();
        }, 0);
      }
    });
  }

  function createReader(location: string, size: number): MediaReader {
    let closed = false;
    return {
      size,
      async read(start, end, readOptions) {
        if (closed) throw new PlatformUsageError('closed', 'The reader is closed');
        checkRange(start, end, size);
        reads.push([start, end]);
        if (readOptions?.signal?.aborted) return failure('aborted', 'Aborted before reading');
        if (start === end) return { ok: true, value: new Uint8Array(0) };
        await settle();
        settledStarts.push(start);
        if (closed) return failure('aborted', 'The reader was closed during the read');
        if (readOptions?.signal?.aborted) return failure('aborted', 'Aborted while reading');
        const file = files.get(location);
        if (!file) return failure('not-found', `Nothing at ${location} any more`);
        if (file.size !== size) return failure('changed', `The file is no longer ${size} bytes`);
        const injected = options.failRead?.(start, end);
        if (injected) return { ok: false, failure: injected };
        taken += end - start;
        const value = new Uint8Array(end - start);
        for (let index = 0; index < value.length; index += 1) {
          value[index] = file.byteAt(start + index);
        }
        return { ok: true, value };
      },
      close() {
        closed = true;
      },
    };
  }

  const access: MediaAccess = {
    async open(location, openOptions) {
      if (openOptions?.signal?.aborted) return failure('aborted', 'Aborted before opening');
      await Promise.resolve();
      if (openOptions?.signal?.aborted) return failure('aborted', 'Aborted while opening');
      if (!location.startsWith('virtual:')) return failure('permission-denied', 'Not served');
      const file = files.get(location);
      if (!file) return failure('not-found', `Nothing at ${location}`);
      return { ok: true, value: createReader(location, file.size) };
    },
  };

  return { access, files, reads, settledStarts, bytesTaken: () => taken };
}

type VirtualAccess = ReturnType<typeof createVirtualAccess>;

async function openReader(virtual: VirtualAccess, file: VirtualFile): Promise<MediaReader> {
  virtual.files.set('virtual:file', file);
  const opened = await virtual.access.open('virtual:file');
  if (!opened.ok) throw new Error(`open failed: ${opened.failure.code}`);
  return opened.value;
}

function valueOf<T>(result: MediaResult<T>): T {
  if (!result.ok) throw new Error(`expected a value, got ${result.failure.code}`);
  return result.value;
}

function failureOf(result: MediaResult<unknown>): MediaFailure {
  if (result.ok) throw new Error('expected a failure');
  return result.failure;
}

function byStart(ranges: readonly Range[]): Range[] {
  return [...ranges].sort((a, b) => a[0] - b[0]);
}

// Every expected value below comes from a Node script that builds the sampled bytes with its own loop and hashes
// them with `crypto.createHash('sha256')`, never from the code under test.
// 3 MiB of zero bytes: `head -c 3145728 /dev/zero | sha256sum`.
const ZEROS_3_MIB = 'bbd05cf6097ac9b1f89ea29d2542c1b7b67ee46848393895f5a9e43fa1f621e5';

const sampleTable: readonly (readonly [string, number, readonly Range[], string])[] = [
  [
    'an empty file',
    0,
    [],
    'fp1-0-e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
  ],
  [
    'one byte',
    1,
    [[0, 1]],
    'fp1-1-6e340b9cffb37a989ca544e6bb780a2c78901d3fb33738768511a30617afa01d',
  ],
  [
    '1000 bytes',
    1000,
    [[0, 1000]],
    'fp1-1000-945acdf575d6a2430bf4d6163e1d03b4b0b896fcef107c8b24bf7ff07a621fa3',
  ],
  [
    'C - 1',
    C - 1,
    [[0, C - 1]],
    'fp1-1048575-6d9d672887a2c76ebcce99e683bfcc26c216278dcd9cbdc034ae8b209faf3a1a',
  ],
  [
    'C',
    C,
    [[0, C]],
    'fp1-1048576-18ab771ffbea5e95e0ca6759a9f94c0bf96eda93eab812eb59649f87e66ec8e4',
  ],
  [
    'C + 1',
    C + 1,
    [
      [0, C],
      [C, C + 1],
    ],
    'fp1-1048577-c34b79697dae5b04361f6664ca9864a980b8497d20841127043b61e096905ce3',
  ],
  [
    '2C + 5',
    2 * C + 5,
    [
      [0, C],
      [C, 2 * C],
      [2 * C, 2 * C + 5],
    ],
    'fp1-2097157-17f3d9b4b8e9af9c9f7eec1ad8a1fa5eb90a2af80b534b69ca3aeeb95f82b8df',
  ],
  [
    '3C - 1',
    3 * C - 1,
    [
      [0, C],
      [C, 2 * C],
      [2 * C, 3 * C - 1],
    ],
    'fp1-3145727-e843e4da0144b204ae94ea2f9fb1d329066482ce8a7df6e673595aab201ba4e6',
  ],
  [
    '3C, the whole file',
    3 * C,
    [
      [0, C],
      [C, 2 * C],
      [2 * C, 3 * C],
    ],
    'fp1-3145728-b664763aecf1319e2d5531ecd6c8eccf58db545ebe123fdf153de652c45d5d94',
  ],
  [
    '3C + 1, the middle range starts at C',
    3 * C + 1,
    [
      [0, C],
      [C, 2 * C],
      [2 * C + 1, 3 * C + 1],
    ],
    'fp1-3145729-d19355f3e017fe1a1d99add56ea6ebfcd2f43aaa372fa3644e02c7afabbda185',
  ],
  [
    '3C + 2, the middle range starts at C + 1',
    3 * C + 2,
    [
      [0, C],
      [C + 1, 2 * C + 1],
      [2 * C + 2, 3 * C + 2],
    ],
    'fp1-3145730-327ccdab1db3e4aa1d2a0b8e143c28188151dd6d1462fca80bbfbebf158841a6',
  ],
  [
    '4C',
    4 * C,
    [
      [0, C],
      [1_572_864, 2_621_440],
      [3 * C, 4 * C],
    ],
    'fp1-4194304-5f455abf92fd5a99a9871ad7b154bd5fbff1208ccddb82872506f83499430896',
  ],
  [
    '1 GiB + 7',
    GIB + 7,
    [
      [0, C],
      [536_346_627, 537_395_203],
      [1_072_693_255, 1_073_741_831],
    ],
    'fp1-1073741831-a6a1005c0394daf0e362a04c0d6ba5c57253a2fbcaaffbc6505062031bc51491',
  ],
];

async function fingerprintOfPattern(size: number, options: VirtualOptions = {}) {
  const virtual = createVirtualAccess(options);
  const reader = await openReader(virtual, patternFile(size));
  const result = await fingerprintReader(reader);
  return { virtual, result };
}

describe('the sample is one mebibyte', () => {
  it('is 1 048 576 bytes', () => {
    expect(FINGERPRINT_SAMPLE_BYTES).toBe(1_048_576);
  });
});

describe('sampledRanges (FP1)', () => {
  it.each(sampleTable)(
    'for %s is the whole file, or its first, middle, and last mebibyte',
    (_label, size, ranges) => {
      expect(sampledRanges(size)).toEqual(ranges);
    },
  );
});

describe('fingerprintReader reads', () => {
  it.each(sampleTable)(
    'only the sampled ranges, none above 1 MiB, for %s',
    async (_label, size, ranges) => {
      const { virtual, result } = await fingerprintOfPattern(size);

      valueOf(result);
      expect(byStart(virtual.reads)).toEqual(ranges);
      expect(virtual.reads.filter(([start, end]) => end - start > C)).toEqual([]);
    },
  );

  it('exactly 3 MiB of a file of 1 GiB + 7', async () => {
    const { virtual, result } = await fingerprintOfPattern(GIB + 7);

    valueOf(result);
    expect(virtual.bytesTaken()).toBe(3 * C);
  });

  it('nothing at all for an empty file', async () => {
    const { virtual, result } = await fingerprintOfPattern(0);

    valueOf(result);
    expect(virtual.reads).toEqual([]);
  });
});

describe('fingerprintReader value', () => {
  it.each(sampleTable)(
    'is fp1-<size>-<sha256 of the sampled bytes> for %s',
    async (_label, size, _ranges, expected) => {
      const { result } = await fingerprintOfPattern(size);

      expect(valueOf(result)).toBe(expected);
    },
  );

  it('is the FIPS 180-2 vector for the bytes "abc"', async () => {
    const virtual = createVirtualAccess();
    const reader = await openReader(virtual, bytesFile(new TextEncoder().encode('abc')));

    const result = await fingerprintReader(reader);

    expect(valueOf(result)).toBe(
      'fp1-3-ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });

  it('hashes the 3 MiB sampled from 4 MiB of zero bytes', async () => {
    const virtual = createVirtualAccess();
    const reader = await openReader(virtual, zeroFile(4 * C));

    const result = await fingerprintReader(reader);

    expect(valueOf(result)).toBe(`fp1-4194304-${ZEROS_3_MIB}`);
  });

  it('does not depend on the bytes outside the sample (FP4)', async () => {
    const outside = (index: number): boolean =>
      (index >= C && index < 1_572_864) || (index >= 2_621_440 && index < 3 * C);
    const virtual = createVirtualAccess();
    const base = patternFile(4 * C);
    const reader = await openReader(virtual, {
      size: base.size,
      byteAt: (index) => (outside(index) ? 255 - base.byteAt(index) : base.byteAt(index)),
    });

    const result = await fingerprintReader(reader);

    expect(valueOf(result)).toBe(sampleTable.find(([, size]) => size === 4 * C)?.[3]);
  });

  it('changes when one sampled byte changes', async () => {
    const virtual = createVirtualAccess();
    const base = patternFile(4 * C);
    const flipAt = 1_572_864 + 5;
    const reader = await openReader(virtual, {
      size: base.size,
      byteAt: (index) => (index === flipAt ? (base.byteAt(index) + 1) % 256 : base.byteAt(index)),
    });

    const result = await fingerprintReader(reader);

    expect(valueOf(result)).not.toBe(sampleTable.find(([, size]) => size === 4 * C)?.[3]);
  });

  it('is the same on every call and when the reads settle in the opposite order', async () => {
    const forward = await fingerprintOfPattern(3 * C + 2);
    const again = await fingerprintOfPattern(3 * C + 2);
    const reversed = await fingerprintOfPattern(3 * C + 2, { reverseOrder: true });

    expect(valueOf(again.result)).toBe(valueOf(forward.result));
    expect(valueOf(reversed.result)).toBe(valueOf(forward.result));
    expect(reversed.virtual.settledStarts).toEqual([2 * C + 2, C + 1, 0]);
  });

  it('survives structuredClone as plain data', async () => {
    const { result } = await fingerprintOfPattern(1000);

    expect(structuredClone(result)).toEqual(result);
  });
});

describe('fingerprintReader failures', () => {
  it('throws, reading nothing, when there is no crypto.subtle', async () => {
    const virtual = createVirtualAccess();
    const reader = await openReader(virtual, patternFile(4 * C));
    vi.stubGlobal('crypto', {});
    try {
      await expect(fingerprintReader(reader)).rejects.toThrow('crypto.subtle');
    } finally {
      vi.unstubAllGlobals();
    }
    expect(virtual.reads).toEqual([]);
  });
  it('resolves aborted, reading nothing, for a signal that has already fired', async () => {
    const virtual = createVirtualAccess();
    const reader = await openReader(virtual, patternFile(4 * C));

    const result = await fingerprintReader(reader, { signal: AbortSignal.abort() });

    expect(failureOf(result).code).toBe('aborted');
    expect(failureOf(result).readFailure).toBeUndefined();
    expect(virtual.reads).toEqual([]);
  });

  it('resolves aborted for a signal that fires while the reads are in flight', async () => {
    const virtual = createVirtualAccess();
    const reader = await openReader(virtual, patternFile(4 * C));
    const controller = new AbortController();

    const pending = fingerprintReader(reader, { signal: controller.signal });
    controller.abort();

    const failed = failureOf(await pending);
    expect(failed.code).toBe('aborted');
    expect(failed.readFailure).toBeUndefined();
  });

  it('resolves aborted when the reader answers aborted, as when it is closed in flight', async () => {
    const virtual = createVirtualAccess();
    const reader = await openReader(virtual, patternFile(4 * C));

    const pending = fingerprintReader(reader);
    reader.close();

    expect(failureOf(await pending).code).toBe('aborted');
  });

  it.each([
    ['first', 0],
    ['middle', 1_572_864],
    ['last', 3 * C],
  ])(
    'resolves read-failed, carrying the failure, when the %s range cannot be read',
    async (_label, at) => {
      const injected: PlatformFailure = { code: 'io-error', message: 'the disk went away' };
      const { result } = await fingerprintOfPattern(4 * C, {
        failRead: (start) => (start === at ? injected : undefined),
      });

      const failed = failureOf(result);
      expect(failed.code).toBe('read-failed');
      expect(failed.readFailure).toEqual(injected);
      expect(failed.message).toBe('the disk went away');
    },
  );

  it.each(['not-found', 'permission-denied', 'changed', 'too-large'] as const)(
    'carries a %s failure of the file as read-failed',
    async (code) => {
      const injected: PlatformFailure = { code, message: `a ${code} failure` };
      const { result } = await fingerprintOfPattern(2000, { failRead: () => injected });

      expect(failureOf(result)).toEqual({
        code: 'read-failed',
        message: `a ${code} failure`,
        readFailure: injected,
      });
    },
  );

  it('rethrows misuse of the reader instead of resolving it', async () => {
    const virtual = createVirtualAccess();
    const reader = await openReader(virtual, patternFile(1000));
    reader.close();

    const run = fingerprintReader(reader);

    await expect(run).rejects.toEqual(
      expect.objectContaining({ name: 'PlatformUsageError', code: 'closed' }),
    );
  });
});

describe('fingerprintReader and core', () => {
  const project: Project = {
    schemaVersion: 1,
    id: 'fingerprints',
    name: 'Fingerprints',
    canvas: { aspect: { w: 16, h: 9 }, background: 'black' },
    defaultFit: 'fit',
    assets: {},
    sequence: [],
    captions: [],
    music: [{ id: 'music-1', volume: 1, clips: [] }],
    narration: { volume: 1, clips: [] },
    ducking: { enabled: false, amount: 0.5 },
  };

  function photoWith(fingerprint: string): NewAsset {
    return {
      kind: 'photo',
      fingerprint,
      fileName: 'a.jpg',
      locations: { linux: '/a.jpg' },
      metadata: { mimeType: 'image/jpeg', width: 10, height: 10, orientation: 1 },
    };
  }

  function addedWith(fingerprint: string) {
    return addAssets(project, [photoWith(fingerprint)], { newId: () => 'photo-1' });
  }

  it('starts from a project that validates', () => {
    expect(validateProject(project)).toEqual([]);
  });

  it.each(sampleTable)(
    'makes a fingerprint that a project accepts, for %s',
    (_label, _size, _ranges, expected) => {
      const result = addedWith(expected);

      if (!result.ok) throw new Error('the asset was rejected');
      expect(Object.keys(result.project.assets)).toEqual(['photo-1']);
      expect(validateProject(result.project)).toEqual([]);
    },
  );

  it.each([
    ['uppercase hex', `fp1-3-${'AB'.repeat(32)}`],
    ['a leading zero in the size', `fp1-03-${'ab'.repeat(32)}`],
    ['63 digits', `fp1-3-${'a'.repeat(63)}`],
  ])('makes a project refuse a fingerprint with %s, so the check can fail', (_label, bad) => {
    const run = () => addedWith(bad);

    expect(run).toThrow(expect.objectContaining({ name: 'ProjectModelError' }));
  });
});

describe('the virtual MediaAccess', () => {
  it('passes the MediaAccess contract suite', async () => {
    const results = await runContractSuite(mediaAccessContract, () => {
      const virtual = createVirtualAccess();
      let seeded = 0;
      return {
        access: virtual.access,
        async seed(bytes: Uint8Array) {
          seeded += 1;
          const location = `virtual:seeded-${seeded}`;
          virtual.files.set(location, bytesFile(new Uint8Array(bytes)));
          return location;
        },
        missingLocation: 'virtual:missing',
        outsideLocation: 'elsewhere:file',
        async change(location: string, bytes: Uint8Array) {
          virtual.files.set(location, bytesFile(new Uint8Array(bytes)));
        },
        bytesTaken: virtual.bytesTaken,
      };
    });

    expect(results.cases.filter((result) => result.status !== 'passed')).toEqual([]);
    expect(results.passed).toBe(mediaAccessContract.cases.length);
  });
});
