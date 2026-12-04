import { describe, expect, it } from 'vitest';

import type { PickedAsset } from '../index';
import { codeOf, makeFakeOpfs, pattern, value } from './fake-opfs';
import { createBrowserAssetPicker, createBrowserMediaAccess } from './index';
import type { ChooseFiles, FilePickRequest } from './index';
import { TEMPORARY_FOLDER } from './opfs';

function fileOf(name: string, bytes: Uint8Array<ArrayBuffer>, type = ''): File {
  return new File([bytes], name, { type });
}

function setup(answer: (request: FilePickRequest) => Promise<readonly File[]> | readonly File[]) {
  const fake = makeFakeOpfs();
  const requests: FilePickRequest[] = [];
  const chooseFiles: ChooseFiles = async (request) => {
    requests.push(request);
    return answer(request);
  };
  return {
    fake,
    requests,
    picker: createBrowserAssetPicker({ root: fake.root, chooseFiles }),
    access: createBrowserMediaAccess({ root: fake.root }),
  };
}

const mediaPaths = (fake: ReturnType<typeof makeFakeOpfs>): string[] =>
  fake.paths().filter((path) => path.startsWith('media/'));

describe('AssetPicker over a fake origin private file system', () => {
  it('copies each chosen file into media/ and gives locations MediaAccess reads back byte for byte', async () => {
    const photo = pattern(6000, 2);
    const clip = pattern(10, 5);
    const { picker, access } = setup(() => [
      fileOf('Beach.JPG', photo, 'image/jpeg'),
      fileOf('clip.mp4', clip, 'video/mp4'),
    ]);

    const assets = value(await picker.pick('visual'));

    expect(assets.map(({ name, size, mimeType }) => ({ name, size, mimeType }))).toEqual([
      { name: 'Beach.JPG', size: 6000, mimeType: 'image/jpeg' },
      { name: 'clip.mp4', size: 10, mimeType: 'video/mp4' },
    ]);
    const first = value(await access.open((assets[0] as PickedAsset).location));
    expect(first.size).toBe(6000);
    expect(value(await first.read(0, 6000))).toEqual(photo);
    const second = value(await access.open((assets[1] as PickedAsset).location));
    expect(value(await second.read(0, 10))).toEqual(clip);
  });

  it('is plain data', async () => {
    const { picker } = setup(() => [fileOf('a.png', pattern(4), 'image/png')]);

    const assets = value(await picker.pick('visual'));

    expect(structuredClone(assets)).toEqual(assets);
  });

  it('names a copy apart from the original, keeping its lower-case extension', async () => {
    const { fake, picker } = setup(() => [
      fileOf('../Weird Name.MOV', pattern(4)),
      fileOf('no extension', pattern(4)),
      fileOf('same.png', pattern(4)),
      fileOf('same.png', pattern(5)),
    ]);

    const assets = value(await picker.pick('visual'));

    expect(assets.map((asset) => asset.name)).toEqual([
      '../Weird Name.MOV',
      'no extension',
      'same.png',
      'same.png',
    ]);
    const uuid = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
    const paths = mediaPaths(fake);
    expect(paths).toHaveLength(4);
    expect(paths.filter((path) => new RegExp(`^media/${uuid}\\.mov$`).test(path))).toHaveLength(1);
    expect(paths.filter((path) => new RegExp(`^media/${uuid}$`).test(path))).toHaveLength(1);
    expect(paths.filter((path) => new RegExp(`^media/${uuid}\\.png$`).test(path))).toHaveLength(2);
  });

  it('copies a file of several chunks', async () => {
    const big = pattern(9 * 1024 * 1024, 4);
    const { picker, access } = setup(() => [fileOf('big.mp4', big)]);

    const [asset] = value(await picker.pick('visual'));

    const reader = value(await access.open((asset as PickedAsset).location));
    expect(reader.size).toBe(big.length);
    expect(value(await reader.read(4 * 1024 * 1024 - 2, 4 * 1024 * 1024 + 2))).toEqual(
      big.slice(4 * 1024 * 1024 - 2, 4 * 1024 * 1024 + 2),
    );
  });

  it('copies an empty file', async () => {
    const { picker } = setup(() => [fileOf('empty.wav', new Uint8Array(0))]);

    const [asset] = value(await picker.pick('audio'));

    expect(asset).toMatchObject({ name: 'empty.wav', size: 0, mimeType: '' });
  });

  it('answers cancelled, not an exception, when the dialog is dismissed', async () => {
    const { fake, picker } = setup(() => []);

    const result = await picker.pick('visual');

    expect(codeOf(result)).toBe('cancelled');
    expect(fake.paths()).toEqual([]);
    expect(fake.control.rootCalls).toBe(0);
  });

  it('opens the dialog before it awaits anything, inside the user gesture', async () => {
    const { picker, requests } = setup(() => []);

    const pending = picker.pick('audio');

    expect(requests).toHaveLength(1);
    await pending;
  });

  it('offers photos and videos for visual and audio files for audio', async () => {
    const { picker, requests } = setup(() => []);

    await picker.pick('visual');
    await picker.pick('audio');

    const mimeTypes = (request: FilePickRequest | undefined) => Object.keys(request?.accept ?? {});
    expect(mimeTypes(requests[0]).every((type) => /^(image|video)\//.test(type))).toBe(true);
    expect(mimeTypes(requests[0])).toEqual(
      expect.arrayContaining(['image/jpeg', 'image/png', 'video/mp4']),
    );
    expect(mimeTypes(requests[1]).every((type) => type.startsWith('audio/'))).toBe(true);
    expect(mimeTypes(requests[1])).toEqual(expect.arrayContaining(['audio/mpeg', 'audio/wav']));
  });

  it.each([
    ['SecurityError', 'permission-denied'],
    ['NotAllowedError', 'permission-denied'],
    ['NotSupportedError', 'unsupported'],
    ['UnknownError', 'io-error'],
  ])('answers a dialog that throws %s as %s', async (name, code) => {
    const { picker } = setup(() => {
      throw new DOMException('refused', name);
    });

    expect(codeOf(await picker.pick('visual'))).toBe(code);
  });

  it('rethrows what is not a DOMException, as a bug', async () => {
    const { picker } = setup(() => {
      throw new TypeError('bug');
    });

    await expect(picker.pick('visual')).rejects.toThrow(TypeError);
  });

  it('removes the copies already made when a later file does not fit', async () => {
    const { fake, picker } = setup(() => [
      fileOf('a.png', pattern(10)),
      fileOf('b.png', pattern(100)),
    ]);
    fake.control.quotaBytes = 50;

    const result = await picker.pick('visual');

    expect(codeOf(result)).toBe('no-space');
    expect(fake.paths()).toEqual([]);
  });

  it('answers the original failure when a copy already made cannot be removed', async () => {
    const { fake, picker } = setup(() => [
      fileOf('a.png', pattern(10)),
      fileOf('b.png', pattern(100)),
    ]);
    fake.control.quotaBytes = 50;
    fake.control.failRemoveIn = { directory: 'media', error: 'InvalidStateError' };

    const result = await picker.pick('visual');

    expect(codeOf(result)).toBe('no-space');
  });

  it('answers a file that cannot be read as a failure and leaves nothing staged', async () => {
    const unreadable = fileOf('c.png', pattern(10));
    Object.defineProperty(unreadable, 'slice', {
      value: () => {
        throw new DOMException('gone', 'NotFoundError');
      },
    });
    const { fake, picker } = setup(() => [fileOf('a.png', pattern(10)), unreadable]);

    const result = await picker.pick('visual');

    expect(codeOf(result)).toBe('not-found');
    expect(mediaPaths(fake)).toEqual([]);
    expect(fake.paths().filter((path) => path.startsWith(`${TEMPORARY_FOLDER}/`))).toEqual([]);
  });

  it('answers a storage failure as a failure', async () => {
    const { fake, picker } = setup(() => [fileOf('a.png', pattern(100))]);
    fake.control.quotaBytes = 10;

    const result = await picker.pick('visual');

    expect(codeOf(result)).toBe('no-space');
    expect(fake.paths()).toEqual([]);
  });

  it('answers unsupported without a file system', async () => {
    const picker = createBrowserAssetPicker({
      root: async () => {
        throw new DOMException('none', 'NotSupportedError');
      },
      chooseFiles: async () => [fileOf('a.png', pattern(4))],
    });

    expect(codeOf(await picker.pick('visual'))).toBe('unsupported');
  });
});
