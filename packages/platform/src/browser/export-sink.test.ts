import { describe, expect, it } from 'vitest';

import { PlatformUsageError } from '../index';
import type { ExportedFile, ExportWriter, PlatformUsageErrorCode } from '../index';
import { codeOf, makeFakeOpfs, pattern, value } from './fake-opfs';
import type { FakeOpfs } from './fake-opfs';
import { createBrowserExportSink, createBrowserMediaAccess } from './index';
import { TEMPORARY_FOLDER } from './opfs';

function setup() {
  const fake = makeFakeOpfs();
  return {
    fake,
    sink: createBrowserExportSink({ root: fake.root }),
    access: createBrowserMediaAccess({ root: fake.root }),
  };
}

const usageError = (code: PlatformUsageErrorCode) =>
  expect.objectContaining({ name: PlatformUsageError.name, code });

const staged = (fake: FakeOpfs): string[] =>
  fake.paths().filter((path) => path.startsWith(`${TEMPORARY_FOLDER}/`));

const published = (fake: FakeOpfs): string[] =>
  fake.paths().filter((path) => !path.startsWith(`${TEMPORARY_FOLDER}/`));

async function exportFile(
  sink: ReturnType<typeof setup>['sink'],
  suggestedName: string,
  data: Uint8Array,
  mimeType: 'video/mp4' | 'video/webm' = 'video/mp4',
): Promise<ExportedFile> {
  const writer = value(await sink.open({ suggestedName, mimeType }));
  value(await writer.write(0, data));
  return value(await writer.close());
}

describe('ExportSink over a fake origin private file system', () => {
  async function openWriter(suggestedName = 'Holiday') {
    const context = setup();
    const writer: ExportWriter = value(
      await context.sink.open({ suggestedName, mimeType: 'video/mp4' }),
    );
    const readBack = async (file: ExportedFile) => {
      const reader = value(await context.access.open(file.location));
      return value(await reader.read(0, reader.size));
    };
    return { ...context, writer, readBack };
  }

  it('gives a location MediaAccess reads back byte for byte, and the file name to show', async () => {
    const { sink, access } = setup();
    const data = pattern(5000, 3);

    const file = await exportFile(sink, 'My Holiday', data);

    expect(file).toEqual({
      location: 'opfs:exports/my-holiday.mp4',
      displayName: 'my-holiday.mp4',
    });
    const reader = value(await access.open(file.location));
    expect(reader.size).toBe(5000);
    expect(value(await reader.read(0, 5000))).toEqual(data);
  });

  it('is plain data', async () => {
    const { sink } = setup();

    const file = await exportFile(sink, 'a', pattern(4));

    expect(structuredClone(file)).toEqual(file);
  });

  it.each([
    ['video/mp4', 'film.mp4'],
    ['video/webm', 'film.webm'],
  ] as const)('names a %s export with its extension', async (mimeType, expected) => {
    const { sink } = setup();

    const file = await exportFile(sink, 'Film', pattern(4), mimeType);

    expect(file.displayName).toBe(expected);
  });

  it.each([
    ['text with spaces and punctuation', 'Trip to Rome!', 'trip-to-rome.mp4'],
    ['a name that already has the extension', 'Film.MP4', 'film.mp4'],
    ['a path', '../../escape/me', 'escape-me.mp4'],
    ['nothing usable', '???', 'movie.mp4'],
    ['the empty name', '', 'movie.mp4'],
  ])('turns %s into a file name directly under exports/', async (_label, suggested, expected) => {
    const { fake, sink } = setup();

    await exportFile(sink, suggested, pattern(4));

    expect(published(fake)).toEqual([`exports/${expected}`]);
  });

  it('never replaces an earlier export that has the same name', async () => {
    const { fake, sink } = setup();
    const first = await exportFile(sink, 'Film', pattern(10, 1));

    const second = await exportFile(sink, 'Film', pattern(20, 2));

    expect(first.displayName).toBe('film.mp4');
    expect(second.displayName).toBe('film-2.mp4');
    expect(fake.read('exports/film.mp4')).toEqual(pattern(10, 1));
    expect(fake.read('exports/film-2.mp4')).toEqual(pattern(20, 2));
  });

  it('publishes nothing under exports/ until close resolves', async () => {
    const { fake, writer } = await openWriter();
    value(await writer.write(0, pattern(100)));

    expect(published(fake)).toEqual([]);
    value(await writer.close());

    expect(published(fake)).toEqual(['exports/holiday.mp4']);
    expect(staged(fake)).toEqual([]);
  });

  it('writes at each position in call order, a later write over an earlier one', async () => {
    const { writer, readBack } = await openWriter();
    value(await writer.write(0, pattern(8, 1)));
    value(await writer.write(8, pattern(8, 2)));
    value(await writer.write(4, new Uint8Array([9, 9, 9])));
    value(await writer.write(20, new Uint8Array([7])));

    const file = value(await writer.close());

    const expected = new Uint8Array(21);
    expected.set(pattern(8, 1), 0);
    expected.set(pattern(8, 2), 8);
    expected.set([9, 9, 9], 4);
    expected.set([7], 20);
    expect(await readBack(file)).toEqual(expected);
  });

  it('closes with no writes to an empty file', async () => {
    const { writer, readBack } = await openWriter();

    const file = value(await writer.close());

    expect((await readBack(file)).length).toBe(0);
  });

  it('removes the partial file on abort, and no export of the name appears', async () => {
    const { fake, access, writer } = await openWriter();
    value(await writer.write(0, pattern(1000)));
    value(await writer.write(1000, pattern(1000)));

    await writer.abort();

    expect(fake.paths()).toEqual([]);
    expect(codeOf(await access.open('opfs:exports/holiday.mp4'))).toBe('not-found');
  });

  it('leaves an earlier export untouched when a later one is aborted', async () => {
    const { fake, sink } = setup();
    await exportFile(sink, 'Film', pattern(10, 1));
    const writer = value(await sink.open({ suggestedName: 'Film', mimeType: 'video/mp4' }));
    value(await writer.write(0, pattern(500, 2)));

    await writer.abort();

    expect(fake.paths()).toEqual(['exports/film.mp4']);
    expect(fake.read('exports/film.mp4')).toEqual(pattern(10, 1));
  });

  it('abort is idempotent, and a writer then throws closed', async () => {
    const { fake, writer } = await openWriter();
    value(await writer.write(0, pattern(10)));

    await writer.abort();
    await writer.abort();

    expect(fake.paths()).toEqual([]);
    await expect(writer.write(0, pattern(1))).rejects.toEqual(usageError('closed'));
    await expect(writer.close()).rejects.toEqual(usageError('closed'));
  });

  it('answers a failed write as the same failure of every later write and close, and abort cleans up', async () => {
    const { fake, writer } = await openWriter();
    fake.control.failNextWrite = 'QuotaExceededError';

    const first = await writer.write(0, pattern(10));
    const closing = await writer.close();

    expect(codeOf(first)).toBe('no-space');
    expect(closing).toEqual(first);
    await writer.abort();
    expect(fake.paths()).toEqual([]);
  });

  it('answers a failed close as a failure and leaves no file', async () => {
    const { fake, writer } = await openWriter();
    value(await writer.write(0, pattern(10)));
    fake.control.failNextMove = 'InvalidModificationError';

    expect(codeOf(await writer.close())).toBe('io-error');

    expect(fake.paths()).toEqual([]);
  });

  it('answers a missing file system root as a failure of open', async () => {
    const sink = createBrowserExportSink({
      root: async () => {
        throw new DOMException('denied', 'SecurityError');
      },
    });

    expect(codeOf(await sink.open({ suggestedName: 'a', mimeType: 'video/mp4' }))).toBe('io-error');
  });

  it('answers unsupported where the page has no origin private file system', async () => {
    const sink = createBrowserExportSink();

    expect(codeOf(await sink.open({ suggestedName: 'a', mimeType: 'video/mp4' }))).toBe(
      'unsupported',
    );
  });
});
