import type { PlatformResult } from './result';

/** 'visual': photos and videos. 'audio': music and narration. */
export type AssetChoice = 'visual' | 'audio';

/** Chooses media files. UI thread, from a user gesture. */
export interface AssetPicker {
  /** One or more files; choosing none is 'cancelled'. */
  pick(choice: AssetChoice): Promise<PlatformResult<readonly PickedAsset[]>>;
}

export interface PickedAsset {
  /** Readable through MediaAccess. */
  readonly location: string;
  /** The original file name. */
  readonly name: string;
  readonly size: number;
  /** '' when the platform does not know it. */
  readonly mimeType: string;
}
