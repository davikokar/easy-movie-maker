import type { ExportedFile, ExportRequest, ExportSink, MediaAccess } from '../index';
import {
  check,
  failedWith,
  patternBytes,
  readAll,
  sameBytes,
  sameValue,
  skip,
  succeeded,
} from './contract';
import type { ContractSuite } from './contract';
import { writerCases } from './writer-contract';

export interface ExportSinkSubject {
  readonly sink: ExportSink;
  /** Reads the locations the sink gives. */
  readonly access: MediaAccess;
  /** The locations of every file in the export destination now, a partial one included. */
  exportedLocations(): Promise<readonly string[]>;
  /** Present where `open` shows a dialog: the user dismisses the next one. */
  readonly dialog?: { dismissNext(): void };
  /** The destination refuses the next write once (no space, an I/O error); where it can. */
  refuseNextWrite?(): void;
}

const mp4: ExportRequest = { suggestedName: 'My holiday movie.mp4', mimeType: 'video/mp4' };

const hostileNames = [
  '',
  '.',
  ' ',
  '../../outside.mp4',
  '/etc/passwd',
  'C:\\Windows\\movie.mp4',
  'a\\b:c*d?e"f<g>h|i.mp4',
  'CON',
  'a\0b',
  'x'.repeat(1000),
  'Ünïcödé 日本語 🎬',
];

export const exportSinkContract: ContractSuite<ExportSinkSubject> = {
  name: 'ExportSink',
  cases: [
    {
      name: 'close resolves a readable location and a name to show',
      async run({ sink, access }) {
        const bytes = patternBytes(2000);
        const writer = succeeded(await sink.open(mp4), 'open');
        succeeded(await writer.write(0, bytes), 'write');
        const closed = succeeded(await writer.close(), 'close');
        check(
          typeof closed.displayName === 'string' && closed.displayName !== '',
          'no name to show',
        );
        sameBytes(
          await readAll(access, closed.location, 'read the export'),
          bytes,
          'the exported file',
        );
      },
    },
    {
      name: 'open accepts both mime types',
      async run({ sink }) {
        for (const mimeType of ['video/mp4', 'video/webm'] as const) {
          const writer = succeeded(
            await sink.open({ suggestedName: 'movie', mimeType }),
            `open ${mimeType}`,
          );
          succeeded(await writer.close(), `close ${mimeType}`);
        }
      },
    },
    {
      name: 'a suggested name is made a valid file name inside the destination',
      async run(subject) {
        const { sink, access } = subject;
        for (const suggestedName of hostileNames) {
          const label = JSON.stringify(suggestedName.slice(0, 20));
          const writer = succeeded(
            await sink.open({ suggestedName, mimeType: 'video/mp4' }),
            `open ${label}`,
          );
          succeeded(await writer.write(0, patternBytes(16)), `write ${label}`);
          const closed = succeeded(await writer.close(), `close ${label}`);
          check(closed.displayName !== '', `no name to show for ${label}`);
          check(
            (await subject.exportedLocations()).includes(closed.location),
            `the export of ${label} is not in the destination`,
          );
          sameBytes(
            await readAll(access, closed.location, `read ${label}`),
            patternBytes(16),
            `export of ${label}`,
          );
        }
      },
    },
    {
      name: 'a dismissed dialog is cancelled and leaves nothing',
      async run(subject) {
        if (!subject.dialog) skip('the export shows no dialog to dismiss');
        subject.dialog.dismissNext();
        failedWith(await subject.sink.open(mp4), 'cancelled', 'open with a dismissed dialog');
        sameValue((await subject.exportedLocations()).length, 0, 'files in the destination');
      },
    },
    {
      name: 'abort deletes the partial file',
      async run(subject) {
        const writer = succeeded(await subject.sink.open(mp4), 'open');
        succeeded(await writer.write(0, patternBytes(5000)), 'write');
        await writer.abort();
        sameValue(
          (await subject.exportedLocations()).length,
          0,
          'files in the destination after abort',
        );
      },
    },
    ...writerCases<ExportSinkSubject, ExportedFile>((subject) => ({
      start: async () => succeeded(await subject.sink.open(mp4), 'open'),
      finished: (closed) => readAll(subject.access, closed.location, 'read the finished export'),
      visibleFiles: async () => (await subject.exportedLocations()).length,
      refuseNextWrite: subject.refuseNextWrite && (() => subject.refuseNextWrite?.()),
    })),
  ],
};
