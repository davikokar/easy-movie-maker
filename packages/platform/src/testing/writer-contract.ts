import type { ByteWriter } from '../index';
import {
  check,
  failedWith,
  patternBytes,
  sameBytes,
  sameValue,
  skip,
  succeeded,
  throwsUsageError,
} from './contract';
import type { ContractCase } from './contract';

/** How the shared writer cases reach one kind of writer and look at its destination. */
export interface WriterHarness<Closed> {
  /** Opens a writer on an empty destination. */
  start(): Promise<ByteWriter<Closed>>;
  /** The bytes of the finished file. */
  finished(closed: Closed): Promise<Uint8Array>;
  /** How many files are at the destination now: closed ones, and a partial one where the platform shows it. */
  visibleFiles(): Promise<number>;
  /** The destination refuses the next write once (no space, an I/O error); where it can. */
  refuseNextWrite?(): void;
}

const invalidPositions: readonly (readonly [string, number])[] = [
  ['a negative position', -1],
  ['a fractional position', 1.5],
  ['a NaN position', Number.NaN],
  ['an infinite position', Number.POSITIVE_INFINITY],
  ['an unsafe position', Number.MAX_SAFE_INTEGER + 2],
];

/** The rules of `ByteWriter` (positions, one write at a time, close, abort), for any destination. */
export function writerCases<Subject, Closed>(
  harnessOf: (subject: Subject) => WriterHarness<Closed>,
): readonly ContractCase<Subject>[] {
  const writerCase = (
    name: string,
    run: (harness: WriterHarness<Closed>, writer: ByteWriter<Closed>) => Promise<void>,
  ): ContractCase<Subject> => ({
    name: `writer: ${name}`,
    async run(subject) {
      const harness = harnessOf(subject);
      await run(harness, await harness.start());
    },
  });

  return [
    writerCase('sequential writes are read back in order', async (harness, writer) => {
      const first = patternBytes(100, 1);
      const second = patternBytes(50, 2);
      succeeded(await writer.write(0, first), 'first write');
      succeeded(await writer.write(100, second), 'second write');
      const closed = succeeded(await writer.close(), 'close');
      const expected = new Uint8Array(150);
      expected.set(first, 0);
      expected.set(second, 100);
      sameBytes(await harness.finished(closed), expected, 'the finished file');
    }),

    writerCase('a gap reads back as zero bytes', async (harness, writer) => {
      const data = patternBytes(10, 3);
      succeeded(await writer.write(100, data), 'write after a gap');
      const closed = succeeded(await writer.close(), 'close');
      const expected = new Uint8Array(110);
      expected.set(data, 100);
      sameBytes(await harness.finished(closed), expected, 'the finished file');
    }),

    writerCase('a later write overwrites an earlier one', async (harness, writer) => {
      succeeded(await writer.write(8, patternBytes(8, 1)), 'write at 8');
      succeeded(await writer.write(0, patternBytes(12, 2)), 'write at 0 over it');
      succeeded(await writer.write(4, new Uint8Array([9, 9])), 'write at 4 over that');
      const closed = succeeded(await writer.close(), 'close');
      const expected = new Uint8Array(16);
      expected.set(patternBytes(8, 1), 8);
      expected.set(patternBytes(12, 2), 0);
      expected.set([9, 9], 4);
      sameBytes(await harness.finished(closed), expected, 'the finished file');
    }),

    writerCase('a write leaves the caller its buffer', async (harness, writer) => {
      const data = patternBytes(64, 4);
      const original = data.slice();
      succeeded(await writer.write(0, data), 'write');
      check(
        data.byteLength === 64 && data.buffer.byteLength === 64,
        'the buffer was detached or transferred',
      );
      data.fill(0xff);
      const closed = succeeded(await writer.close(), 'close');
      sameBytes(
        await harness.finished(closed),
        original,
        'the finished file after the caller reused its buffer',
      );
    }),

    writerCase('a second write before the first settles is busy', async (harness, writer) => {
      const first = writer.write(0, patternBytes(10, 1));
      await throwsUsageError(
        'busy',
        () => writer.write(10, patternBytes(10, 2)),
        'a second write in flight',
      );
      succeeded(await first, 'the first write');
      succeeded(await writer.write(10, patternBytes(10, 2)), 'a write after the first settled');
      const closed = succeeded(await writer.close(), 'close');
      sameValue((await harness.finished(closed)).length, 20, 'length');
    }),

    writerCase(
      'a position that is not a non-negative safe integer is invalid-range',
      async (_harness, writer) => {
        for (const [label, position] of invalidPositions) {
          await throwsUsageError(
            'invalid-range',
            () => writer.write(position, patternBytes(4)),
            label,
          );
        }
        await writer.abort();
      },
    ),

    writerCase('close with no writes gives an empty file', async (harness, writer) => {
      const closed = succeeded(await writer.close(), 'close');
      sameValue((await harness.finished(closed)).length, 0, 'length');
      sameValue(await harness.visibleFiles(), 1, 'files at the destination');
    }),

    writerCase('a closed writer is closed', async (harness, writer) => {
      succeeded(await writer.write(0, patternBytes(8)), 'write');
      succeeded(await writer.close(), 'close');
      sameValue(await harness.visibleFiles(), 1, 'files at the destination');
      await throwsUsageError('closed', () => writer.write(8, patternBytes(8)), 'write after close');
      await throwsUsageError('closed', () => writer.close(), 'close after close');
    }),

    writerCase('an abort before any close removes everything written', async (harness, writer) => {
      succeeded(await writer.write(0, patternBytes(1000)), 'write');
      succeeded(await writer.write(1000, patternBytes(1000)), 'second write');
      await writer.abort();
      sameValue(await harness.visibleFiles(), 0, 'files at the destination after abort');
    }),

    writerCase('abort is idempotent and leaves the writer closed', async (harness, writer) => {
      succeeded(await writer.write(0, patternBytes(10)), 'write');
      await writer.abort();
      await writer.abort();
      sameValue(await harness.visibleFiles(), 0, 'files at the destination after abort');
      await throwsUsageError(
        'closed',
        () => writer.write(0, patternBytes(10)),
        'write after abort',
      );
      await throwsUsageError('closed', () => writer.close(), 'close after abort');
    }),

    writerCase('abort before any write leaves nothing', async (harness, writer) => {
      await writer.abort();
      sameValue(await harness.visibleFiles(), 0, 'files at the destination after abort');
    }),

    writerCase(
      'abort during a write settles the write and leaves nothing',
      async (harness, writer) => {
        const pending = writer.write(0, patternBytes(5000));
        await writer.abort();
        await pending;
        sameValue(await harness.visibleFiles(), 0, 'files at the destination after abort');
        await throwsUsageError(
          'closed',
          () => writer.write(0, patternBytes(8)),
          'write after abort',
        );
        await throwsUsageError('closed', () => writer.close(), 'close after abort');
      },
    ),

    writerCase(
      'abort during close leaves nothing under the name, and close answers aborted',
      async (harness, writer) => {
        succeeded(await writer.write(0, patternBytes(100)), 'write');
        const closing = writer.close();
        await writer.abort();
        failedWith(await closing, 'aborted', 'close that was aborted');
        sameValue(await harness.visibleFiles(), 0, 'files at the destination after abort');
        await throwsUsageError(
          'closed',
          () => writer.write(0, patternBytes(8)),
          'write after abort',
        );
        await throwsUsageError('closed', () => writer.close(), 'close after abort');
      },
    ),

    writerCase('abort after close resolved changes nothing', async (harness, writer) => {
      const bytes = patternBytes(100, 6);
      succeeded(await writer.write(0, bytes), 'write');
      const closed = succeeded(await writer.close(), 'close');
      await writer.abort();
      await writer.abort();
      sameValue(await harness.visibleFiles(), 1, 'files at the destination after a late abort');
      sameBytes(await harness.finished(closed), bytes, 'the finished file after a late abort');
    }),

    writerCase(
      'a failed writer keeps failing, and abort still cleans up',
      async (harness, writer) => {
        if (!harness.refuseNextWrite) skip('the destination cannot refuse a write');
        succeeded(await writer.write(0, patternBytes(10, 1)), 'a write before the refusal');
        harness.refuseNextWrite();
        const first = await writer.write(10, patternBytes(10, 2));
        check(!first.ok, 'the refused write succeeded');
        sameValue(await writer.write(20, patternBytes(10, 3)), first, 'a write after the failure');
        sameValue(await writer.close(), first, 'close after the failure');
        await writer.abort();
        sameValue(await harness.visibleFiles(), 0, 'files at the destination after abort');
      },
    ),
  ];
}
