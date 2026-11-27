import { describe, expect, it } from 'vitest';

import { FIXTURES } from './fixtures/index';
import { CURRENT_SCHEMA_VERSION, parseProjectFile } from './index';
import { MIGRATIONS, runMigrations } from './migrations';
import type { Migration } from './migrations';

type Raw = Readonly<Record<string, unknown>>;

function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null) {
    Object.values(value).forEach((member) => deepFreeze(member));
    Object.freeze(value);
  }
  return value;
}

const toVersion = (from: number, extra: Raw = {}): Migration => ({
  from,
  migrate: (raw) => ({ ...raw, ...extra, schemaVersion: from + 1 }),
});

describe('the chain of this version', () => {
  it('is empty while schema version 1 is the only one, and the current version is 1', () => {
    expect([CURRENT_SCHEMA_VERSION, MIGRATIONS.length]).toEqual([1, 0]);
  });

  it('is contiguous from version 1 and reaches the current version', () => {
    const steps = MIGRATIONS.map((migration) => migration.from);

    expect(steps).toEqual(
      Array.from({ length: CURRENT_SCHEMA_VERSION - 1 }, (_, index) => index + 1),
    );
  });
});

describe('the stored fixtures (F8)', () => {
  it('has at least one fixture for every version up to the current one', () => {
    const missing = Array.from({ length: CURRENT_SCHEMA_VERSION }, (_, index) => index + 1).filter(
      (version) => !FIXTURES.some((fixture) => fixture.schemaVersion === version),
    );

    expect(missing).toEqual([]);
  });

  it('declares in each text the version it is registered under, with a unique name', () => {
    const wrong = FIXTURES.filter(
      (fixture) =>
        (JSON.parse(fixture.text) as { schemaVersion?: unknown }).schemaVersion !==
        fixture.schemaVersion,
    ).map((fixture) => fixture.name);
    const names = FIXTURES.map((fixture) => fixture.name);

    expect({ wrong, duplicates: names.length - new Set(names).size }).toEqual({
      wrong: [],
      duplicates: 0,
    });
  });

  it('upgrades every fixture older than the current version through the real chain', () => {
    const older = FIXTURES.filter((fixture) => fixture.schemaVersion < CURRENT_SCHEMA_VERSION);

    const failures = older.filter((fixture) => {
      const result = parseProjectFile(fixture.text);
      return !result.ok || result.migratedFrom !== fixture.schemaVersion;
    });

    expect(failures.map((fixture) => fixture.name)).toEqual([]);
  });
});

describe('runMigrations', () => {
  it('applies two steps in order, each from the previous result', () => {
    const order: number[] = [];
    const chain: Migration[] = [
      { from: 1, migrate: (raw) => (order.push(1), { ...raw, schemaVersion: 2, first: true }) },
      {
        from: 2,
        migrate: (raw) => (
          order.push(2),
          { ...raw, schemaVersion: 3, sawFirst: raw.first === true }
        ),
      },
    ];

    const result = runMigrations({ schemaVersion: 1 }, 1, 3, chain);

    expect({ order, result }).toEqual({
      order: [1, 2],
      result: { ok: true, raw: { schemaVersion: 3, first: true, sawFirst: true } },
    });
  });

  it('starts at the file’s version, skipping earlier steps', () => {
    const calls: number[] = [];
    const chain: Migration[] = [
      { from: 1, migrate: (raw) => (calls.push(1), { ...raw, schemaVersion: 2 }) },
      { from: 2, migrate: (raw) => (calls.push(2), { ...raw, schemaVersion: 3 }) },
    ];

    runMigrations({ schemaVersion: 2 }, 2, 3, chain);

    expect(calls).toEqual([2]);
  });

  it('reports a step that throws, naming the version', () => {
    const chain: Migration[] = [
      {
        from: 1,
        migrate: () => {
          throw new Error('boom');
        },
      },
    ];

    const result = runMigrations({ schemaVersion: 1 }, 1, 2, chain);

    expect(result).toEqual({
      ok: false,
      message: 'migration from schema version 1 threw: boom',
    });
  });

  it.each([
    ['the same version', (raw: Raw) => ({ ...raw, schemaVersion: 1 })],
    ['a version two steps ahead', (raw: Raw) => ({ ...raw, schemaVersion: 3 })],
    ['no schemaVersion', () => ({})],
    ['a string version', () => ({ schemaVersion: '2' })],
    ['null', () => null as unknown as Record<string, unknown>],
  ])('reports a step that returns %s', (_label, migrate) => {
    const result = runMigrations({ schemaVersion: 1 }, 1, 2, [{ from: 1, migrate }]);

    expect(result.ok).toBe(false);
  });

  it('reports a gap in the chain', () => {
    const result = runMigrations({ schemaVersion: 1 }, 1, 3, [toVersion(2)]);

    expect(result).toEqual({ ok: false, message: 'no migration from schema version 1' });
  });

  it('does not mutate its input, even when frozen', () => {
    const input = deepFreeze({ schemaVersion: 1, nested: { list: [1, 2] } });

    const result = runMigrations(input, 1, 2, [toVersion(1, { added: true })]);

    expect(result.ok && result.raw.added).toBe(true);
    expect(input).toEqual({ schemaVersion: 1, nested: { list: [1, 2] } });
  });
});
