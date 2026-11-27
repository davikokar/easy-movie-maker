import { TimingError } from './errors';
import {
  assertNonNegativeSafeInteger,
  assertWithinSafeRange,
  roundHalfUp,
  type Micros,
} from './micros';

/** The source range and speed of a video clip, as the project model stores them. */
export interface SourceTimeMapping {
  readonly in: Micros;
  readonly out: Micros;
  readonly speed: number;
}

function assertMapping(mapping: SourceTimeMapping): void {
  assertNonNegativeSafeInteger(mapping.in, 'in');
  assertNonNegativeSafeInteger(mapping.out, 'out');
  if (mapping.out < mapping.in) {
    throw new TimingError('invalid-range', `out (${mapping.out}) is before in (${mapping.in})`);
  }
  if (!Number.isFinite(mapping.speed) || mapping.speed <= 0) {
    throw new TimingError(
      'invalid-speed',
      `speed must be finite and greater than 0, got ${mapping.speed}`,
    );
  }
}

/** `round((out − in) / speed)`: one double division, half up (R2). 0 is valid. */
export function effectiveDuration(mapping: SourceTimeMapping): Micros {
  assertMapping(mapping);

  const duration = roundHalfUp((mapping.out - mapping.in) / mapping.speed);

  assertWithinSafeRange(duration, 'effective duration');
  return duration;
}

/** `in + round((t − clipStart) × speed)`, limited to `out − 1` (R3); `t` must lie inside the clip. */
export function toSourceTime(
  mapping: SourceTimeMapping,
  clipStart: Micros,
  timelineTime: Micros,
): Micros {
  const duration = effectiveDuration(mapping);
  assertNonNegativeSafeInteger(clipStart, 'clipStart');
  assertNonNegativeSafeInteger(timelineTime, 'timelineTime');

  if (timelineTime < clipStart || timelineTime - clipStart >= duration) {
    throw new TimingError(
      'outside-clip',
      `timeline time ${timelineTime} is outside the clip [${clipStart}, ${clipStart + duration})`,
    );
  }

  const offset = roundHalfUp((timelineTime - clipStart) * mapping.speed);
  return Math.min(mapping.in + offset, mapping.out - 1);
}
