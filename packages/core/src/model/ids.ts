/** Identifies an entry of `Project.assets` (M3). */
export type AssetId = string & { readonly __brand: 'AssetId' };

/** Identifies a clip in the sequence or on an audio track (M3). */
export type ClipId = string & { readonly __brand: 'ClipId' };

/** Unchecked cast: the schema and the ID generator guarantee the format (M4). */
export function asAssetId(value: string): AssetId {
  return value as AssetId;
}

/** Unchecked cast: the schema and the ID generator guarantee the format (M4). */
export function asClipId(value: string): ClipId {
  return value as ClipId;
}
