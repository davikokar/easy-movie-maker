export type TimingErrorCode =
  | 'not-integer'
  | 'negative'
  | 'unsafe-integer'
  | 'invalid-range'
  | 'invalid-speed'
  | 'invalid-frame-rate'
  | 'outside-clip'
  | 'transition-exceeds-clip';

// Marks a programming error: the schema and the commands keep real input valid.
export class TimingError extends RangeError {
  readonly code: TimingErrorCode;

  constructor(code: TimingErrorCode, message: string) {
    super(message);
    this.name = 'TimingError';
    this.code = code;
  }
}
