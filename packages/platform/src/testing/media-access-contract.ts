import type { MediaAccess, MediaReader } from '../index';
import {
  check,
  failedWith,
  isPlainData,
  patternBytes,
  sameBytes,
  sameValue,
  skip,
  succeeded,
  throwsUsageError,
} from './contract';
import type { ContractCase, ContractSuite } from './contract';

export interface MediaAccessSubject {
  readonly access: MediaAccess;
  /** Puts a file in place and returns the location `access` reads it at. */
  seed(bytes: Uint8Array): Promise<string>;
  /** A location `access` serves, with no file there. */
  readonly missingLocation: string;
  /** A location with data behind it that `access` must not serve (another origin, outside the store). */
  readonly outsideLocation: string;
  /** Replaces the file at `location` with `bytes`; absent where the platform cannot change a file. */
  change?(location: string, bytes: Uint8Array): Promise<void>;
  /** The bytes the implementation has taken from its source so far (file or network), where it can count them. */
  bytesTaken?(): number;
}

const SIZE = 1000;
// A transfer unit a read may take beyond its range; a read of the large file must stay well under the whole file.
const TRANSFER_UNIT = 64 * 1024;
const LARGE_SIZE = 4 * TRANSFER_UNIT;

async function openSeeded(
  subject: MediaAccessSubject,
  bytes: Uint8Array = patternBytes(SIZE),
): Promise<{ location: string; reader: MediaReader; bytes: Uint8Array }> {
  const location = await subject.seed(bytes);
  const reader = succeeded(await subject.access.open(location), 'open');
  return { location, reader, bytes };
}

const invalidRanges: readonly (readonly [string, number, number])[] = [
  ['a negative start', -1, 5],
  ['a negative end', 0, -1],
  ['an end before the start', 5, 4],
  ['an end past the size', 0, SIZE + 1],
  ['a start past the size', SIZE + 1, SIZE + 1],
  ['a fractional start', 0.5, 5],
  ['a fractional end', 0, 5.5],
  ['a NaN start', Number.NaN, 5],
  ['a NaN end', 0, Number.NaN],
  ['an infinite end', 0, Number.POSITIVE_INFINITY],
  ['an unsafe end', 0, Number.MAX_SAFE_INTEGER + 2],
];

const cases: readonly ContractCase<MediaAccessSubject>[] = [
  {
    name: 'open resolves the size',
    async run(subject) {
      const { reader } = await openSeeded(subject);
      check(Number.isSafeInteger(reader.size), 'the size is not a safe integer');
      sameValue(reader.size, SIZE, 'size');
    },
  },
  {
    name: 'an empty file has size 0 and an empty read',
    async run(subject) {
      const { reader } = await openSeeded(subject, new Uint8Array(0));
      sameValue(reader.size, 0, 'size');
      sameValue(succeeded(await reader.read(0, 0), 'read').length, 0, 'length');
    },
  },
  {
    name: 'a read resolves exactly the bytes asked for',
    async run(subject) {
      const { reader, bytes } = await openSeeded(subject);
      const ranges = [
        [0, 1],
        [0, SIZE],
        [SIZE - 1, SIZE],
        [10, 500],
        [499, 501],
        [999, 1000],
      ] as const;
      for (const [start, end] of ranges) {
        const value = succeeded(await reader.read(start, end), `read [${start}, ${end})`);
        sameBytes(value, bytes.subarray(start, end), `read [${start}, ${end})`);
      }
    },
  },
  {
    name: 'an empty range resolves an empty array',
    async run(subject) {
      const { reader } = await openSeeded(subject);
      for (const at of [0, 500, SIZE]) {
        sameValue(
          succeeded(await reader.read(at, at), `read [${at}, ${at})`).length,
          0,
          `length at ${at}`,
        );
      }
    },
  },
  {
    name: 'every read is a fresh buffer the caller owns',
    async run(subject) {
      const { reader, bytes } = await openSeeded(subject);
      const first = succeeded(await reader.read(10, 20), 'first read');
      const second = succeeded(await reader.read(10, 20), 'second read');
      check(first.buffer !== second.buffer, 'two reads share a buffer');
      check(
        first.byteOffset === 0 && first.buffer.byteLength === 10,
        'the buffer is not exactly the range',
      );
      first.fill(0);
      sameBytes(second, bytes.subarray(10, 20), 'the second read after the first was overwritten');
      sameBytes(
        succeeded(await reader.read(10, 20), 'third read'),
        bytes.subarray(10, 20),
        'third read',
      );
    },
  },
  {
    name: 'a range outside the file is invalid-range',
    async run(subject) {
      const { reader, bytes } = await openSeeded(subject);
      for (const [label, start, end] of invalidRanges) {
        await throwsUsageError('invalid-range', () => reader.read(start, end), label);
      }
      sameBytes(
        succeeded(await reader.read(0, 4), 'a read after misuse'),
        bytes.subarray(0, 4),
        'a read after misuse',
      );
    },
  },
  {
    name: 'overlapping reads each resolve their own range',
    async run(subject) {
      const { reader, bytes } = await openSeeded(subject);
      const ranges = [
        [0, 100],
        [50, 150],
        [900, 1000],
        [0, SIZE],
        [100, 101],
        [500, 800],
        [499, 500],
        [250, 750],
      ] as const;
      const results = await Promise.all(ranges.map(([start, end]) => reader.read(start, end)));
      results.forEach((result, index) => {
        const [start, end] = ranges[index] as readonly [number, number];
        sameBytes(
          succeeded(result, `overlapping read [${start}, ${end})`),
          bytes.subarray(start, end),
          `overlapping read [${start}, ${end})`,
        );
      });
    },
  },
  {
    name: 'a missing file is not-found',
    async run(subject) {
      failedWith(
        await subject.access.open(subject.missingLocation),
        'not-found',
        'open of a missing file',
      );
    },
  },
  {
    name: 'a location the implementation does not serve is refused, not read',
    async run(subject) {
      failedWith(
        await subject.access.open(subject.outsideLocation),
        ['permission-denied', 'not-found'],
        'open of a location outside what is served',
      );
    },
  },
  {
    name: 'an already aborted signal gives aborted',
    async run(subject) {
      const location = await subject.seed(patternBytes(SIZE));
      const aborted = AbortSignal.abort();
      failedWith(await subject.access.open(location, { signal: aborted }), 'aborted', 'open');
      const reader = succeeded(await subject.access.open(location), 'open');
      failedWith(await reader.read(0, 10, { signal: aborted }), 'aborted', 'read');
    },
  },
  {
    name: 'an abort during a read gives aborted',
    async run(subject) {
      const { reader } = await openSeeded(subject);
      const controller = new AbortController();
      const pending = reader.read(0, SIZE, { signal: controller.signal });
      controller.abort();
      failedWith(await pending, 'aborted', 'read aborted in flight');
    },
  },
  {
    name: 'an abort during open gives aborted',
    async run(subject) {
      const location = await subject.seed(patternBytes(SIZE));
      const controller = new AbortController();
      const pending = subject.access.open(location, { signal: controller.signal });
      controller.abort();
      failedWith(await pending, 'aborted', 'open aborted in flight');
    },
  },
  {
    name: 'close is idempotent and a later read throws closed',
    async run(subject) {
      const { reader } = await openSeeded(subject);
      reader.close();
      reader.close();
      await throwsUsageError('closed', () => reader.read(0, 10), 'read after close');
    },
  },
  {
    name: 'close resolves reads in flight as aborted',
    async run(subject) {
      const { reader } = await openSeeded(subject);
      const pending = reader.read(0, SIZE);
      reader.close();
      failedWith(await pending, 'aborted', 'read in flight at close');
    },
  },
  {
    name: 'a read of a file whose size changed is changed',
    async run(subject) {
      if (!subject.change) skip('the subject cannot change a file under a reader');
      const { location, reader } = await openSeeded(subject);
      await subject.change(location, patternBytes(SIZE + 10, 5));
      failedWith(await reader.read(0, 10), 'changed', 'read after the file grew');
    },
  },
  {
    name: 'a read takes from the source its range plus at most one transfer unit, never the whole file',
    async run(subject) {
      const count = subject.bytesTaken;
      if (!count) skip('the subject cannot count the bytes taken from its source');
      const bytesTaken = (): number => count.call(subject);
      const bytes = patternBytes(LARGE_SIZE, 3);
      const location = await subject.seed(bytes);
      const reader = succeeded(await subject.access.open(location), 'open');
      const atOpen = bytesTaken();
      check(
        atOpen <= TRANSFER_UNIT,
        `open took ${atOpen} bytes, more than a transfer unit (${TRANSFER_UNIT})`,
      );

      const value = succeeded(await reader.read(1000, 1100), 'read [1000, 1100)');
      sameBytes(value, bytes.subarray(1000, 1100), 'read [1000, 1100)');
      const taken = bytesTaken() - atOpen;

      check(
        taken >= 100,
        `the read took ${taken} bytes, fewer than the 100 it returned: not counted`,
      );
      check(
        taken <= 100 + TRANSFER_UNIT,
        `a read of 100 bytes took ${taken} bytes of a ${LARGE_SIZE}-byte file`,
      );
    },
  },
  {
    name: 'results are plain data',
    async run(subject) {
      const { reader } = await openSeeded(subject);
      isPlainData(succeeded(await reader.read(0, 10), 'read'), 'a read value');
      isPlainData(await subject.access.open(subject.missingLocation), 'a failure result');
    },
  },
];

export const mediaAccessContract: ContractSuite<MediaAccessSubject> = {
  name: 'MediaAccess',
  cases,
};
