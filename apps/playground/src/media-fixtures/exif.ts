export type ByteOrder = 'little' | 'big';

const SOI_LENGTH = 2;
const EXIF_IDENTIFIER = [0x45, 0x78, 0x69, 0x66, 0x00, 0x00];
const ORIENTATION_TAG = 0x0112;
const SHORT_TYPE = 3;

/** An APP1 segment whose IFD0 holds one Orientation entry. */
export function orientationSegment(orientation: number, byteOrder: ByteOrder): Uint8Array {
  const little = byteOrder === 'little';
  // Marker, length, "Exif\0\0", TIFF header, IFD0 with one 12-byte entry, and the next-IFD offset.
  const tiff = new Uint8Array(8 + 2 + 12 + 4);
  const view = new DataView(tiff.buffer);
  tiff.set([little ? 0x49 : 0x4d, little ? 0x49 : 0x4d]);
  view.setUint16(2, 0x002a, little);
  view.setUint32(4, 8, little);
  view.setUint16(8, 1, little);
  view.setUint16(10, ORIENTATION_TAG, little);
  view.setUint16(12, SHORT_TYPE, little);
  view.setUint32(14, 1, little);
  view.setUint16(18, orientation, little);
  view.setUint32(22, 0, little);

  const body = new Uint8Array(EXIF_IDENTIFIER.length + tiff.length);
  body.set(EXIF_IDENTIFIER);
  body.set(tiff, EXIF_IDENTIFIER.length);
  const segment = new Uint8Array(4 + body.length);
  segment.set([0xff, 0xe1]);
  new DataView(segment.buffer).setUint16(2, 2 + body.length);
  segment.set(body, 4);
  return segment;
}

/** The JPEG with an Orientation entry inserted straight after its SOI marker. */
export function withOrientation(
  jpeg: Uint8Array,
  orientation: number,
  byteOrder: ByteOrder,
): Uint8Array {
  if (jpeg[0] !== 0xff || jpeg[1] !== 0xd8) throw new Error('not a JPEG: no SOI marker');
  const segment = orientationSegment(orientation, byteOrder);
  const result = new Uint8Array(jpeg.length + segment.length);
  result.set(jpeg.subarray(0, SOI_LENGTH));
  result.set(segment, SOI_LENGTH);
  result.set(jpeg.subarray(SOI_LENGTH), SOI_LENGTH + segment.length);
  return result;
}

const APP2_MARKER = 0xe2;
const SOS_MARKER = 0xda;
const ICC_IDENTIFIER = [...'ICC_PROFILE'].map((character) => character.charCodeAt(0)).concat(0);

/** The JPEG without its APP2 ICC_PROFILE segments; the encoder embeds a third-party sRGB profile. */
export function withoutIccProfile(jpeg: Uint8Array): Uint8Array {
  if (jpeg[0] !== 0xff || jpeg[1] !== 0xd8) throw new Error('not a JPEG: no SOI marker');
  const kept: Uint8Array[] = [jpeg.subarray(0, SOI_LENGTH)];
  let at = SOI_LENGTH;
  while (at < jpeg.length) {
    const marker = jpeg[at + 1];
    if (jpeg[at] !== 0xff || marker === undefined) throw new Error('not a JPEG: bad marker');
    if (marker === SOS_MARKER) break;
    const end = at + 2 + (((jpeg[at + 2] ?? 0) << 8) | (jpeg[at + 3] ?? 0));
    if (end > jpeg.length) throw new Error('not a JPEG: a segment runs past the end');
    const isIcc =
      marker === APP2_MARKER && ICC_IDENTIFIER.every((value, i) => jpeg[at + 4 + i] === value);
    if (!isIcc) kept.push(jpeg.subarray(at, end));
    at = end;
  }
  kept.push(jpeg.subarray(at));
  const result = new Uint8Array(kept.reduce((sum, part) => sum + part.length, 0));
  let offset = 0;
  for (const part of kept) {
    result.set(part, offset);
    offset += part.length;
  }
  return result;
}
