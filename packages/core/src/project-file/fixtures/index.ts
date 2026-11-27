import { v1EveryField } from './v1-every-field';
import { v1Empty } from './v1-empty';
import { v1Skeleton } from './v1-skeleton';

export interface ProjectFixture {
  readonly name: string;
  /** The `schemaVersion` the text declares. */
  readonly schemaVersion: number;
  /** The exact file text. */
  readonly text: string;
}

/** Every stored project file. Frozen per version once the user has reviewed version 1 (ADR-0010). */
export const FIXTURES: readonly ProjectFixture[] = [
  { name: 'v1-empty', schemaVersion: 1, text: v1Empty },
  { name: 'v1-skeleton', schemaVersion: 1, text: v1Skeleton },
  { name: 'v1-every-field', schemaVersion: 1, text: v1EveryField },
];
