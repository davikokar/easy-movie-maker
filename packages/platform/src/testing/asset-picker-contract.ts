import type { AssetPicker, MediaAccess } from '../index';
import {
  check,
  failedWith,
  isPlainData,
  patternBytes,
  readAll,
  sameBytes,
  sameValue,
  succeeded,
} from './contract';
import type { ContractSuite } from './contract';

export interface AssetPickerSubject {
  readonly picker: AssetPicker;
  /** Reads the locations the picker gives. */
  readonly access: MediaAccess;
  /** The user's answer to the next dialog: these files. */
  choose(files: readonly { name: string; bytes: Uint8Array; mimeType: string }[]): void;
  /** The user's answer to the next dialog: closing it. */
  dismiss(): void;
}

export const assetPickerContract: ContractSuite<AssetPickerSubject> = {
  name: 'AssetPicker',
  cases: [
    {
      name: 'a dismissed dialog is cancelled',
      async run(subject) {
        for (const choice of ['visual', 'audio'] as const) {
          subject.dismiss();
          failedWith(
            await subject.picker.pick(choice),
            'cancelled',
            `pick(${choice}) with a dismissed dialog`,
          );
        }
      },
    },
    {
      name: 'choosing no file is cancelled',
      async run(subject) {
        subject.choose([]);
        failedWith(await subject.picker.pick('visual'), 'cancelled', 'pick with no file chosen');
      },
    },
    {
      name: 'one file is picked with its name, size, and type, and is readable',
      async run(subject) {
        const bytes = patternBytes(777);
        subject.choose([{ name: 'Holiday 01.JPG', bytes, mimeType: 'image/jpeg' }]);
        const picked = succeeded(await subject.picker.pick('visual'), 'pick');
        sameValue(picked.length, 1, 'files picked');
        const [asset] = picked;
        check(asset !== undefined, 'no asset');
        sameValue(asset.name, 'Holiday 01.JPG', 'name');
        sameValue(asset.size, 777, 'size');
        sameValue(asset.mimeType, 'image/jpeg', 'mimeType');
        sameBytes(
          await readAll(subject.access, asset.location, 'read the picked file'),
          bytes,
          'the picked file',
        );
        isPlainData(picked, 'the picked assets');
      },
    },
    {
      name: 'several files are picked in order, each readable',
      async run(subject) {
        const files = [
          { name: 'a.mp4', bytes: patternBytes(300, 1), mimeType: 'video/mp4' },
          { name: 'b.png', bytes: patternBytes(10, 2), mimeType: 'image/png' },
          { name: 'c.wav', bytes: new Uint8Array(0), mimeType: 'audio/wav' },
        ];
        subject.choose(files);
        const picked = succeeded(await subject.picker.pick('visual'), 'pick');
        sameValue(
          picked.map((asset) => asset.name),
          ['a.mp4', 'b.png', 'c.wav'],
          'names',
        );
        sameValue(new Set(picked.map((asset) => asset.location)).size, 3, 'distinct locations');
        for (const [index, asset] of picked.entries()) {
          const expected = files[index]?.bytes ?? new Uint8Array(0);
          sameValue(asset.size, expected.length, `size of ${asset.name}`);
          sameBytes(
            await readAll(subject.access, asset.location, `read ${asset.name}`),
            expected,
            asset.name,
          );
        }
      },
    },
    {
      name: 'an unknown type is the empty string',
      async run(subject) {
        subject.choose([{ name: 'clip.xyz', bytes: patternBytes(5), mimeType: '' }]);
        const picked = succeeded(await subject.picker.pick('audio'), 'pick');
        sameValue(picked[0]?.mimeType, '', 'mimeType');
      },
    },
  ],
};
