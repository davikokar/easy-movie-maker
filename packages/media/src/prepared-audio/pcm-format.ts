export const PCM1_HEADER_BYTES = 32;
export const PCM1_SAMPLE_RATE = 48_000;
export const PCM1_CHANNELS = 2;
export const PCM1_BYTES_PER_FRAME = 8;

const MAGIC = 'MMPCMF32';
const FORMAT_VERSION = 1;
const MAX_FRAMES = BigInt(Number.MAX_SAFE_INTEGER);

export type Pcm1HeaderProblem =
  | 'too-short'
  | 'magic'
  | 'version'
  | 'header-length'
  | 'sample-rate'
  | 'channels'
  | 'frames'
  | 'size';

export type Pcm1HeaderResult =
  | { readonly ok: true; readonly frames: number }
  | { readonly ok: false; readonly problem: Pcm1HeaderProblem };

/** The file's exact size: the header and `frames` interleaved stereo frames. */
export function pcm1FileSize(frames: number): number {
  assertFrames(frames);
  const size = PCM1_HEADER_BYTES + frames * PCM1_BYTES_PER_FRAME;
  if (!Number.isSafeInteger(size))
    throw new RangeError(`${frames} frames make a file too large to size`);
  return size;
}

function assertFrames(frames: number): void {
  if (!Number.isSafeInteger(frames) || frames < 1) {
    throw new RangeError(`frame count ${frames} is not a safe integer of at least 1`);
  }
}

export function encodePcm1Header(frames: number): Uint8Array {
  assertFrames(frames);
  const bytes = new Uint8Array(PCM1_HEADER_BYTES);
  const view = new DataView(bytes.buffer);
  for (let i = 0; i < MAGIC.length; i++) bytes[i] = MAGIC.charCodeAt(i);
  view.setUint32(8, FORMAT_VERSION, true);
  view.setUint32(12, PCM1_HEADER_BYTES, true);
  view.setUint32(16, PCM1_SAMPLE_RATE, true);
  view.setUint32(20, PCM1_CHANNELS, true);
  view.setBigUint64(24, BigInt(frames), true);
  return bytes;
}

/** `fileSize` is the whole file's size in bytes; only the first 32 bytes of `header` are read. */
export function parsePcm1Header(header: Uint8Array, fileSize: number): Pcm1HeaderResult {
  if (header.length < PCM1_HEADER_BYTES) return { ok: false, problem: 'too-short' };
  const view = new DataView(header.buffer, header.byteOffset, PCM1_HEADER_BYTES);
  for (let i = 0; i < MAGIC.length; i++) {
    if (header[i] !== MAGIC.charCodeAt(i)) return { ok: false, problem: 'magic' };
  }
  if (view.getUint32(8, true) !== FORMAT_VERSION) return { ok: false, problem: 'version' };
  if (view.getUint32(12, true) !== PCM1_HEADER_BYTES)
    return { ok: false, problem: 'header-length' };
  if (view.getUint32(16, true) !== PCM1_SAMPLE_RATE) return { ok: false, problem: 'sample-rate' };
  if (view.getUint32(20, true) !== PCM1_CHANNELS) return { ok: false, problem: 'channels' };
  const frames = view.getBigUint64(24, true);
  if (frames < 1n || frames > MAX_FRAMES) return { ok: false, problem: 'frames' };
  if (!Number.isSafeInteger(fileSize) || BigInt(fileSize) !== 32n + frames * 8n) {
    return { ok: false, problem: 'size' };
  }
  return { ok: true, frames: Number(frames) };
}

/** Interleaves `left` and `right` as little-endian 32-bit floats, whatever the host's byte order. */
export function encodePcm1Samples(left: Float32Array, right: Float32Array): Uint8Array {
  if (left.length !== right.length) throw new RangeError('the channels differ in length');
  const bytes = new Uint8Array(left.length * PCM1_BYTES_PER_FRAME);
  const view = new DataView(bytes.buffer);
  for (let i = 0; i < left.length; i++) {
    view.setFloat32(i * 8, left[i]!, true);
    view.setFloat32(i * 8 + 4, right[i]!, true);
  }
  return bytes;
}

/** Fills `into` with left, right, left, … from whole frames of little-endian floats. */
export function decodePcm1Samples(bytes: Uint8Array, into: Float32Array): void {
  if (bytes.length !== into.length * 4) {
    throw new RangeError(`${bytes.length} bytes do not fill ${into.length} samples`);
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
  for (let i = 0; i < into.length; i++) into[i] = view.getFloat32(i * 4, true);
}
