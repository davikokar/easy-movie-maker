/** Identifies an entry of `Project.assets` (M3). */
export type AssetId = string & { readonly __brand: 'AssetId' };

/** Identifies a clip in the sequence or on an audio track (M3). */
export type ClipId = string & { readonly __brand: 'ClipId' };

const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;
const PRESET_ID_PATTERN =
  /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*(?:\.[a-z][a-z0-9]*(?:-[a-z0-9]+)*)*@[1-9][0-9]*$/;

/** M4: 1 to 64 letters, digits, `_` or `-`, starting with a letter or digit. Internal: not exported from the package. */
export function isId(value: string): boolean {
  return ID_PATTERN.test(value);
}

/** S4: a versioned preset ID of at most 64 characters. Internal: not exported from the package. */
export function isPresetId(value: string): boolean {
  return value.length <= 64 && PRESET_ID_PATTERN.test(value);
}

/** Unchecked cast: the schema and the ID generator guarantee the format (M4). */
export function asAssetId(value: string): AssetId {
  return value as AssetId;
}

/** Unchecked cast: the schema and the ID generator guarantee the format (M4). */
export function asClipId(value: string): ClipId {
  return value as ClipId;
}
