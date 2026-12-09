export const OUTPUT_SAMPLE_RATE = 48_000;
export const MIN_SAMPLE_RATE = 8_000;
export const MAX_SAMPLE_RATE = 384_000;

const PASSBAND_MAX_HZ = 18_000;
const PASSBAND_NYQUIST_FRACTION = 0.408;
const STOPBAND_START_HZ = 24_000;
const MAX_KERNEL_TAPS_AT_LOW_RATES = 64;
const LOW_RATES_MAX_HZ = 64_000;
/** The design aims no deeper than this; more only widens the main lobe. */
const MAX_DESIGN_ATTENUATION_DB = 110;
/** Above this many coefficients (32 MiB) a phase's row is computed again for each output frame. */
const MAX_TABLE_ENTRIES = 4_194_304;

export function isSupportedSampleRate(rate: number): boolean {
  return Number.isInteger(rate) && rate >= MIN_SAMPLE_RATE && rate <= MAX_SAMPLE_RATE;
}

function assertSupportedSampleRate(rate: number): void {
  if (!isSupportedSampleRate(rate)) {
    throw new RangeError(
      `sample rate ${rate} is not an integer from ${MIN_SAMPLE_RATE} to ${MAX_SAMPLE_RATE} Hz`,
    );
  }
}

function gcd(a: number, b: number): number {
  let high = a;
  let low = b;
  while (low !== 0) [high, low] = [low, high % low];
  return high;
}

/** Floor of `x / y` for non-negative safe integers, exact where the division could round up. */
function floorDiv(x: number, y: number): number {
  return (x - (x % y)) / y;
}

/** Input frames per output frame, as the integer ratio `step / denominator`. */
function ratioOf(inputRate: number): { step: number; denominator: number } {
  const divisor = gcd(inputRate, OUTPUT_SAMPLE_RATE);
  return { step: inputRate / divisor, denominator: OUTPUT_SAMPLE_RATE / divisor };
}

/** Frames out for `frames` in: `round(frames × 48 000 / inputRate)`, half up, in integers. */
export function resampledLength(frames: number, inputRate: number): number {
  assertSupportedSampleRate(inputRate);
  if (!Number.isSafeInteger(frames) || frames < 0) {
    throw new RangeError(`frame count ${frames} is not a non-negative safe integer`);
  }
  const { step, denominator } = ratioOf(inputRate);
  const count = 2n * BigInt(frames) * BigInt(denominator) + BigInt(step);
  return Number(count / (2n * BigInt(step)));
}

/** Taps per output sample and channel: 64 up to 64 000 Hz, then an even number within `ceil(rate / 1 000)`. */
export function kernelTaps(inputRate: number): number {
  if (inputRate <= LOW_RATES_MAX_HZ) return MAX_KERNEL_TAPS_AT_LOW_RATES;
  return 2 * Math.floor(Math.ceil(inputRate / 1_000) / 2);
}

/** The highest tone whose level and shape the resampler keeps. */
export function passbandLimitHz(inputRate: number): number {
  return Math.min(PASSBAND_MAX_HZ, PASSBAND_NYQUIST_FRACTION * inputRate);
}

/** The input position of output frame `n`, `whole + rem / denominator`, exactly, from integers. */
export interface PositionStepper {
  whole: number;
  rem: number;
  readonly denominator: number;
  advance(): void;
}

export function createPositionStepper(inputRate: number): PositionStepper {
  assertSupportedSampleRate(inputRate);
  const { step, denominator } = ratioOf(inputRate);
  const stepWhole = floorDiv(step, denominator);
  const stepRem = step % denominator;
  return {
    whole: 0,
    rem: 0,
    denominator,
    advance() {
      this.whole += stepWhole;
      this.rem += stepRem;
      if (this.rem >= denominator) {
        this.rem -= denominator;
        this.whole += 1;
      }
    },
  };
}

function besselI0(x: number): number {
  const quarter = (x * x) / 4;
  let term = 1;
  let sum = 1;
  for (let k = 1; term > sum * 1e-17; k++) {
    term *= quarter / (k * k);
    sum += term;
  }
  return sum;
}

interface KernelDesign {
  readonly taps: number;
  /** In cycles per input sample. */
  readonly cutoff: number;
  readonly beta: number;
}

/** A Kaiser-windowed sinc cut midway between the passband's limit and the stopband's start. */
function designKernel(inputRate: number): KernelDesign {
  const taps = kernelTaps(inputRate);
  const passHz = passbandLimitHz(inputRate);
  const stopHz = inputRate > OUTPUT_SAMPLE_RATE ? STOPBAND_START_HZ : inputRate - passHz;
  const transition = (stopHz - passHz) / inputRate;
  const reachable = 8 + 14.36 * transition * (taps - 1);
  const attenuation = Math.min(MAX_DESIGN_ATTENUATION_DB, reachable);
  return {
    taps,
    cutoff: (passHz + stopHz) / 2 / inputRate,
    beta: 0.1102 * (attenuation - 8.7),
  };
}

/** Coefficients for input frames `whole − taps/2 + 1 … whole + taps/2`, at `whole + phase` with `phase` in [0, 1). */
function fillPhase(design: KernelDesign, phase: number, into: Float64Array, offset: number): void {
  const { taps, cutoff, beta } = design;
  const half = taps / 2;
  const windowScale = 1 / besselI0(beta);
  let sum = 0;
  for (let j = 0; j < taps; j++) {
    const t = phase + half - 1 - j;
    const x = t / half;
    const window = besselI0(beta * Math.sqrt(Math.max(0, 1 - x * x))) * windowScale;
    const sinc = t === 0 ? 2 * cutoff : Math.sin(2 * Math.PI * cutoff * t) / (Math.PI * t);
    const value = sinc * window;
    into[offset + j] = value;
    sum += value;
  }
  for (let j = 0; j < taps; j++) into[offset + j] = into[offset + j]! / sum;
}

export interface Resampler {
  readonly inputRate: number;
  readonly channels: number;
  /** Planar in, planar out; the output so far, which can be empty. */
  push(planes: readonly Float32Array[]): Float32Array[];
  /** The rest of the output, from the input's end taken as zeros; the resampler is then spent. */
  finish(): Float32Array[];
}

function checkPlanes(planes: readonly Float32Array[], channels: number): number {
  if (planes.length !== channels) {
    throw new RangeError(`expected ${channels} channels, got ${planes.length}`);
  }
  const frames = planes[0]!.length;
  if (planes.some((plane) => plane.length !== frames)) {
    throw new RangeError('the channels differ in length');
  }
  return frames;
}

function createPassthrough(channels: number): Resampler {
  let finished = false;
  return {
    inputRate: OUTPUT_SAMPLE_RATE,
    channels,
    push(planes) {
      if (finished) throw new Error('the resampler is finished');
      checkPlanes(planes, channels);
      return planes.map((plane) => plane.slice());
    },
    finish() {
      finished = true;
      return Array.from({ length: channels }, () => new Float32Array(0));
    },
  };
}

/** Input frames `received` so far are all that exist until `finish`; state is the last kernel of them and the position. */
export function createResampler(inputRate: number, channels: number): Resampler {
  assertSupportedSampleRate(inputRate);
  if (!Number.isInteger(channels) || channels < 1) {
    throw new RangeError(`channel count ${channels} is not a positive integer`);
  }
  if (inputRate === OUTPUT_SAMPLE_RATE) return createPassthrough(channels);

  const design = designKernel(inputRate);
  const { taps } = design;
  const half = taps / 2;
  const { step, denominator } = ratioOf(inputRate);
  const position = createPositionStepper(inputRate);
  const cached = denominator * taps <= MAX_TABLE_ENTRIES;
  const table = new Float64Array(cached ? denominator * taps : taps);
  const filled = new Uint8Array(denominator);

  let histories: Float32Array[] = Array.from({ length: channels }, () => new Float32Array(half));
  let base = -half;
  let received = 0;
  let produced = 0;
  let finished = false;

  /** Up to `capacity` outputs whose kernels end before input frame `limit`; `buffers` start at frame `base`. */
  function render(
    buffers: readonly Float32Array[],
    capacity: number,
    limit: number,
  ): Float32Array[] {
    const outputs = Array.from({ length: channels }, () => new Float32Array(capacity));
    let count = 0;
    while (count < capacity && position.whole + half < limit) {
      const phase = position.rem;
      const row = cached ? phase * taps : 0;
      if (!cached || filled[phase] === 0) {
        fillPhase(design, phase / denominator, table, row);
        filled[phase] = 1;
      }
      const first = position.whole - half + 1 - base;
      for (let channel = 0; channel < channels; channel++) {
        const source = buffers[channel]!;
        let sum = 0;
        for (let j = 0; j < taps; j++) sum += source[first + j]! * table[row + j]!;
        outputs[channel]![count] = sum;
      }
      count++;
      position.advance();
    }
    produced += count;
    return outputs.map((output) => (count === capacity ? output : output.subarray(0, count)));
  }

  function append(chunk: readonly Float32Array[], frames: number): Float32Array[] {
    return histories.map((history, channel) => {
      const joined = new Float32Array(history.length + frames);
      joined.set(history);
      joined.set(chunk[channel]!, history.length);
      return joined;
    });
  }

  function keepNeeded(buffers: readonly Float32Array[]): void {
    const drop = position.whole - half + 1 - base;
    histories = drop > 0 ? buffers.map((buffer) => buffer.slice(drop)) : [...buffers];
    base += Math.max(0, drop);
  }

  return {
    inputRate,
    channels,
    push(planes) {
      if (finished) throw new Error('the resampler is finished');
      const frames = checkPlanes(planes, channels);
      const buffers = append(planes, frames);
      received += frames;
      const capacity = floorDiv(frames * denominator, step) + 2;
      const outputs = render(buffers, capacity, received);
      keepNeeded(buffers);
      return outputs;
    },
    finish() {
      if (finished) throw new Error('the resampler is finished');
      finished = true;
      const total = resampledLength(received, inputRate);
      const padding = half + Math.ceil(step / denominator) + 2;
      const zeros = Array.from({ length: channels }, () => new Float32Array(padding));
      const buffers = append(zeros, padding);
      return render(buffers, total - produced, Number.POSITIVE_INFINITY);
    },
  };
}
