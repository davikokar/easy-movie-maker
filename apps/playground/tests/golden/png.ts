import { crc32, deflateSync, inflateSync } from 'node:zlib';

export interface Rgba {
  width: number;
  height: number;
  pixels: Uint8Array;
}

const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const MAX_SIDE = 16_384;
// The reader refuses a larger header before inflating; the captures are 640 wide.
export const MAX_DECODED_PIXELS = 1024 * 1024;
const COLOUR_TYPE_RGBA = 6;

function chunk(type: string, data: Uint8Array): Buffer {
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

// The same pixels give the same bytes for a given zlib: one IDAT, filter 0, level 9, no other chunk.
export function encodePng(frame: Rgba): Buffer {
  const { width, height, pixels } = frame;
  const validSide = (side: number) => Number.isInteger(side) && side > 0 && side <= MAX_SIDE;
  if (!validSide(width) || !validSide(height)) {
    throw new RangeError(`cannot encode a ${width} x ${height} PNG`);
  }
  const stride = width * 4;
  if (pixels.length !== stride * height) {
    throw new RangeError(`${pixels.length} bytes are not ${width} x ${height} RGBA pixels`);
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = COLOUR_TYPE_RGBA;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw.set(pixels.subarray(y * stride, (y + 1) * stride), y * (stride + 1) + 1);
  }
  return Buffer.concat([
    SIGNATURE,
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const paeth = (a: number, b: number, c: number): number => {
  const estimate = a + b - c;
  const distanceA = Math.abs(estimate - a);
  const distanceB = Math.abs(estimate - b);
  const distanceC = Math.abs(estimate - c);
  if (distanceA <= distanceB && distanceA <= distanceC) return a;
  return distanceB <= distanceC ? b : c;
};

// Reads what encodePng writes, with any of the five row filters; `source` names the file in an error.
export function decodePng(bytes: Uint8Array, source: string): Rgba {
  const fail = (fault: string): never => {
    throw new Error(`${source}: ${fault}`);
  };
  const data = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (data.length < SIGNATURE.length || !data.subarray(0, SIGNATURE.length).equals(SIGNATURE)) {
    return fail('not a PNG (bad signature)');
  }

  let size: { width: number; height: number } | undefined;
  let ended = false;
  const parts: Buffer[] = [];
  let offset = SIGNATURE.length;
  while (offset < data.length) {
    if (ended) fail('data after the IEND chunk');
    if (offset + 12 > data.length) fail('truncated chunk');
    const length = data.readUInt32BE(offset);
    const end = offset + 12 + length;
    if (end > data.length) fail('truncated chunk');
    const type = data.toString('latin1', offset + 4, offset + 8);
    const body = data.subarray(offset + 8, offset + 8 + length);
    if (crc32(data.subarray(offset + 4, offset + 8 + length)) !== data.readUInt32BE(end - 4)) {
      fail(`bad CRC in the ${type} chunk`);
    }
    if (size === undefined && type !== 'IHDR') fail(`the first chunk is ${type}, not IHDR`);
    if (type === 'IHDR') {
      if (size !== undefined || length !== 13) fail('bad IHDR chunk');
      const width = body.readUInt32BE(0);
      const height = body.readUInt32BE(4);
      if (width < 1 || height < 1 || width > MAX_SIDE || height > MAX_SIDE) {
        fail(`unsupported size ${width} x ${height}`);
      }
      if (width * height > MAX_DECODED_PIXELS) {
        fail(`the header claims ${width} x ${height}, above the ${MAX_DECODED_PIXELS} pixel limit`);
      }
      const [depth, colourType, compression, filter, interlace] = body.subarray(8, 13);
      if (depth !== 8 || colourType !== COLOUR_TYPE_RGBA) {
        fail(`unsupported format: bit depth ${depth}, colour type ${colourType}; only 8-bit RGBA`);
      }
      if (compression !== 0 || filter !== 0 || interlace !== 0) {
        fail('unsupported format: compression, filter method, or interlace is not 0');
      }
      size = { width, height };
    } else if (type === 'IDAT') {
      parts.push(body);
    } else if (type === 'IEND') {
      if (length !== 0) fail('bad IEND chunk');
      ended = true;
    } else {
      fail(`unsupported chunk ${type}`);
    }
    offset = end;
  }
  if (size === undefined || !ended) return fail('truncated data: no IHDR or no IEND chunk');
  if (parts.length === 0) return fail('no IDAT chunk');

  const { width, height } = size;
  const stride = width * 4;
  let raw: Buffer;
  try {
    raw = inflateSync(Buffer.concat(parts), { maxOutputLength: (stride + 1) * height });
  } catch (error) {
    return fail(`damaged image data (${error instanceof Error ? error.message : String(error)})`);
  }
  if (raw.length !== (stride + 1) * height) fail('truncated data: too few rows');

  const pixels = new Uint8Array(stride * height);
  for (let y = 0; y < height; y += 1) {
    const filter = raw[y * (stride + 1)];
    const row = y * stride;
    for (let i = 0; i < stride; i += 1) {
      const value = raw[y * (stride + 1) + 1 + i] ?? 0;
      const left = i >= 4 ? (pixels[row + i - 4] ?? 0) : 0;
      const up = y > 0 ? (pixels[row - stride + i] ?? 0) : 0;
      const upLeft = y > 0 && i >= 4 ? (pixels[row - stride + i - 4] ?? 0) : 0;
      let predictor: number;
      if (filter === 0) predictor = 0;
      else if (filter === 1) predictor = left;
      else if (filter === 2) predictor = up;
      else if (filter === 3) predictor = (left + up) >> 1;
      else if (filter === 4) predictor = paeth(left, up, upLeft);
      else return fail(`unknown row filter ${filter} in row ${y}`);
      pixels[row + i] = (value + predictor) & 0xff;
    }
  }
  return { width, height, pixels };
}
