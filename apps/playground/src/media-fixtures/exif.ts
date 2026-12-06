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
