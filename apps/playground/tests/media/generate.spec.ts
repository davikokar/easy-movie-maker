import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { expect, test } from '@playwright/test';

import { gotoWithRetry } from './playground';

interface GeneratedFixture {
  name: string;
  made: Record<string, string | number | boolean>;
  base64: string;
}

const FIXTURE_FOLDER = resolve(import.meta.dirname, '../../../../packages/media/src/fixtures');
const MODULE_SUFFIX = '.fixture.ts';
const GENERATOR = 'apps/playground/src/media-fixtures/generate.ts';
const COMMAND = 'pnpm fixtures:media';

const constantName = (name: string): string =>
  name.replace(/-([a-z0-9])/g, (_match, letter: string) => letter.toUpperCase());

const moduleText = (fixture: GeneratedFixture, provenance: string): string =>
  [
    `// ${provenance}`,
    '// The content is generated test patterns and tones; it has no third-party material.',
    "import type { FixtureMedia } from './index';",
    '',
    `export const ${constantName(fixture.name)}: FixtureMedia = {`,
    `  name: ${JSON.stringify(fixture.name)},`,
    `  made: ${JSON.stringify(fixture.made)},`,
    `  base64: ${JSON.stringify(fixture.base64)},`,
    '};',
    '',
  ].join('\n');

const registryText = (names: readonly string[]): string =>
  [
    `// Written by ${GENERATOR} (\`${COMMAND}\`); only tests import it.`,
    ...names.map((name) => `import { ${constantName(name)} } from './${name}.fixture';`),
    '',
    '/** One generated medium; `made` lists what the generator was asked to make. */',
    'export interface FixtureMedia {',
    '  readonly name: string;',
    '  readonly made: Readonly<Record<string, string | number | boolean>>;',
    '  readonly base64: string;',
    '}',
    '',
    'export const FIXTURE_MEDIA: readonly FixtureMedia[] = [',
    ...names.map((name) => `  ${constantName(name)},`),
    '];',
    '',
    'export function fixtureBytes(fixture: FixtureMedia): Uint8Array {',
    '  return Uint8Array.from(atob(fixture.base64), (character) => character.charCodeAt(0));',
    '}',
    '',
  ].join('\n');

test('generate the fixture media into packages/media/src/fixtures', async ({ page, browser }) => {
  test.setTimeout(300_000);
  await gotoWithRetry(page);
  await page.waitForFunction(() => {
    const host = globalThis as { moviemakerPlayground?: { generateFixtureMedia?: unknown } };
    return typeof host.moviemakerPlayground?.generateFixtureMedia === 'function';
  });

  const fixtures = await page.evaluate(async () => {
    const host = globalThis as {
      moviemakerPlayground?: { generateFixtureMedia?: () => Promise<GeneratedFixture[]> };
    };
    return (await host.moviemakerPlayground?.generateFixtureMedia?.()) ?? [];
  });
  expect(fixtures.length).toBeGreaterThan(0);

  const platform = await page.evaluate(() => navigator.platform);
  const date = new Date().toISOString().slice(0, 10);
  const provenance = `Made in house by ${GENERATOR} (\`${COMMAND}\`) on ${date} in Google Chrome ${browser.version()} on ${platform}.`;

  mkdirSync(FIXTURE_FOLDER, { recursive: true });
  const names = fixtures.map((fixture) => fixture.name);
  for (const stale of readdirSync(FIXTURE_FOLDER)) {
    if (stale.endsWith(MODULE_SUFFIX) && !names.includes(stale.slice(0, -MODULE_SUFFIX.length))) {
      rmSync(join(FIXTURE_FOLDER, stale));
    }
  }
  for (const fixture of fixtures) {
    writeFileSync(
      join(FIXTURE_FOLDER, `${fixture.name}${MODULE_SUFFIX}`),
      moduleText(fixture, provenance),
    );
  }
  writeFileSync(join(FIXTURE_FOLDER, 'index.ts'), registryText(names));
});
