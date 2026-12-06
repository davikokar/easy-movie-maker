import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import ts from 'typescript';
import { afterEach, describe, expect, it } from 'vitest';

// The dependency rules read tables in eslint.config.js that are written by hand. These tests compare them with the
// package.json and tsconfig files that decide what an import resolves to, so a redirected entry point, a package the
// rules never see, or a dependency the allowlist refuses fails here (architecture section 4, Phase 0 Q0.15).
const repoRoot = path.resolve(import.meta.dirname, '../..');

interface LintTables {
  entryPoints: Record<string, string[]>;
  allowedImports: Record<string, string[]>;
  entryIsolation: { package: string }[];
  packageTestImports: string[];
  packageTestEntryPoints: Record<string, string[]>;
  apps: Record<
    string,
    {
      source: string[];
      unitTest: string[];
      specs: Record<string, string[]>;
      configs: Record<string, string[]>;
    }
  >;
}

// A dynamic import of the real file: eslint.config.js is plain JavaScript, which tsconfig.tools.json does not compile.
const realTables: LintTables = await import(
  pathToFileURL(path.join(repoRoot, 'eslint.config.js')).href
);

interface Manifest {
  name?: string;
  exports?: unknown;
  [field: string]: unknown;
}

const dependencyFields = [
  'dependencies',
  'devDependencies',
  'peerDependencies',
  'optionalDependencies',
] as const;

const readManifest = (root: string, folder: string): Manifest | undefined => {
  const file = path.join(root, folder, 'package.json');
  return fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, 'utf8')) as Manifest) : undefined;
};

const declaredNames = (manifest: Manifest | undefined): string[] =>
  dependencyFields.flatMap((field) => Object.keys((manifest?.[field] as object | undefined) ?? {}));

const subfolders = (root: string, parent: string): string[] => {
  const directory = path.join(root, parent);
  if (!fs.existsSync(directory)) return [];
  return fs
    .readdirSync(directory, { withFileTypes: true })
    .filter(
      (entry) =>
        entry.isDirectory() && entry.name !== 'node_modules' && !entry.name.startsWith('.'),
    )
    .map((entry) => entry.name)
    .sort();
};

// '@scope/name/sub' -> '@scope/name', 'name/sub' -> 'name'.
const packageOf = (specifier: string): string =>
  specifier
    .split('/')
    .slice(0, specifier.startsWith('@') ? 2 : 1)
    .join('/');

const isWorkspaceName = (name: string) => name.startsWith('@moviemaker/');

// '@types/react' -> 'react', '@types/scope__name' -> '@scope/name'; undefined for any other name.
const typedPackage = (name: string): string | undefined => {
  if (!name.startsWith('@types/')) return undefined;
  const typed = name.slice('@types/'.length);
  return typed.includes('__') ? `@${typed.replace('__', '/')}` : typed;
};

const unique = (values: string[]) => [...new Set(values)].sort();

// Every package and app folder must be in the lists the lint configuration keeps, and every list entry must be a folder.
const findRegistrationProblems = (root: string, tables: LintTables): string[] => {
  const problems: string[] = [];
  const compare = (parent: string, listName: string, list: Record<string, unknown>) => {
    const folders = subfolders(root, parent);
    for (const folder of folders) {
      if (!(folder in list)) {
        problems.push(`${parent}/${folder} is missing from ${listName} in eslint.config.js`);
      }
    }
    for (const key of Object.keys(list)) {
      if (!folders.includes(key)) {
        problems.push(
          `${listName} in eslint.config.js lists '${key}', which is no folder under ${parent}/`,
        );
      }
    }
  };
  compare('packages', 'entryPoints', tables.entryPoints);
  compare('packages', 'allowedImports', tables.allowedImports);
  compare('apps', 'apps', tables.apps);
  const isolated = tables.entryIsolation.map((row) => row.package);
  for (const [name, specifiers] of Object.entries(tables.entryPoints)) {
    if (specifiers.length > 1 && !isolated.includes(name)) {
      problems.push(
        `${name} has several entry points but no row in entryIsolation in eslint.config.js`,
      );
    }
  }
  return problems;
};

// The file an entry point must map to: the root is src/index.ts and '@moviemaker/p/x' is src/x/index.ts.
const expectedExports = (name: string, specifiers: string[], problems: string[]) => {
  const expected = new Map<string, string>();
  for (const specifier of specifiers) {
    if (specifier === `@moviemaker/${name}`) {
      expected.set('.', './src/index.ts');
    } else if (specifier.startsWith(`@moviemaker/${name}/`)) {
      const subpath = specifier.slice(`@moviemaker/${name}/`.length);
      expected.set(`./${subpath}`, `./src/${subpath}/index.ts`);
    } else {
      problems.push(
        `entryPoints lists '${specifier}' for ${name}, which is not a name of that package`,
      );
    }
  }
  return expected;
};

// Each package's exports must equal its entryPoints row, key for key and file for file.
const findExportProblems = (root: string, tables: LintTables): string[] => {
  const problems: string[] = [];
  for (const [name, specifiers] of Object.entries(tables.entryPoints)) {
    const manifest = readManifest(root, `packages/${name}`);
    const where = `packages/${name}/package.json`;
    if (!manifest) {
      problems.push(`${where} does not exist, but entryPoints lists ${name}`);
      continue;
    }
    if (manifest.name !== `@moviemaker/${name}`) {
      problems.push(`${where} is named '${String(manifest.name)}', expected '@moviemaker/${name}'`);
    }
    const expected = expectedExports(name, specifiers, problems);
    const actual = manifest.exports;
    if (typeof actual !== 'object' || actual === null || Array.isArray(actual)) {
      problems.push(`${where} has no exports object`);
      continue;
    }
    const exported = actual as Record<string, unknown>;
    for (const [key, file] of expected) {
      if (!(key in exported)) {
        problems.push(`${where} does not export '${key}', which entryPoints lists`);
      } else if (exported[key] !== file) {
        problems.push(
          `${where} maps '${key}' to ${JSON.stringify(exported[key])}, expected ${JSON.stringify(file)}`,
        );
      }
    }
    for (const key of Object.keys(exported)) {
      if (!expected.has(key)) {
        problems.push(`${where} exports '${key}', which entryPoints does not list`);
      }
    }
  }
  return problems;
};

// The packages in a manifest must be the ones its allowlist allows, in both directions. Third-party names the root
// already declares (vitest) are not repeated per package, so the root is where a missing one is looked for.
const compareDeclared = (
  where: string,
  manifest: Manifest | undefined,
  rootNames: string[],
  allowedWorkspace: string[],
  allowedThirdParty: string[],
  everyWorkspaceNameAllowed: boolean,
): string[] => {
  const problems: string[] = [];
  const declared = unique(declaredNames(manifest));
  const declaredWorkspace = declared.filter(isWorkspaceName);
  const declaredThirdParty = declared.filter((dependency) => !isWorkspaceName(dependency));
  for (const dependency of declaredWorkspace) {
    if (!allowedWorkspace.includes(dependency)) {
      problems.push(`${where} declares ${dependency}, which its lint allowlist does not allow`);
    }
  }
  if (!everyWorkspaceNameAllowed) {
    for (const dependency of allowedWorkspace) {
      if (!declaredWorkspace.includes(dependency)) {
        problems.push(`${where} does not declare ${dependency}, which its lint allowlist allows`);
      }
    }
  }
  // The types of an allowed package are allowed with it and never required.
  for (const dependency of declaredThirdParty) {
    const typed = typedPackage(dependency);
    const allowed =
      allowedThirdParty.includes(dependency) ||
      (typed !== undefined && allowedThirdParty.includes(typed));
    if (!allowed) {
      problems.push(`${where} declares ${dependency}, which its lint allowlist does not allow`);
    }
  }
  for (const dependency of allowedThirdParty) {
    if (!declaredThirdParty.includes(dependency) && !rootNames.includes(dependency)) {
      problems.push(`${where} does not declare ${dependency}, which its lint allowlist allows`);
    }
  }
  return problems;
};

const findDependencyProblems = (root: string, tables: LintTables): string[] => {
  const rootNames = declaredNames(readManifest(root, '.'));
  const thirdParty = (specifiers: string[]) =>
    unique(
      specifiers
        .filter((specifier) => !isWorkspaceName(specifier) && !specifier.startsWith('node:'))
        .map(packageOf),
    );
  const problems: string[] = [];
  for (const [name, allowed] of Object.entries(tables.allowedImports)) {
    problems.push(
      ...compareDeclared(
        `packages/${name}/package.json`,
        readManifest(root, `packages/${name}`),
        rootNames,
        unique(allowed.filter(isWorkspaceName).map(packageOf)),
        thirdParty([...allowed, ...tables.packageTestImports]),
        false,
      ),
    );
  }
  // An app may import every package, so it may declare any of them but is not required to declare one.
  const everyPackage = unique(Object.values(tables.entryPoints).flat().map(packageOf));
  for (const [name, { source, unitTest, specs, configs }] of Object.entries(tables.apps)) {
    problems.push(
      ...compareDeclared(
        `apps/${name}/package.json`,
        readManifest(root, `apps/${name}`),
        rootNames,
        everyPackage,
        thirdParty([
          ...source,
          ...unitTest,
          ...Object.values(specs).flat(),
          ...Object.values(configs).flat(),
        ]),
        true,
      ),
    );
  }
  return problems;
};

// A test-only entry point must be a real entry point of a package that the row's package may already import.
const findTestEntryPointProblems = (tables: LintTables): string[] => {
  const problems: string[] = [];
  const everyEntryPoint = Object.values(tables.entryPoints).flat();
  for (const [name, specifiers] of Object.entries(tables.packageTestEntryPoints)) {
    const allowed = tables.allowedImports[name];
    if (!allowed) {
      problems.push(`packageTestEntryPoints lists '${name}', which is not in allowedImports`);
      continue;
    }
    for (const specifier of specifiers) {
      if (!everyEntryPoint.includes(specifier)) {
        problems.push(
          `packageTestEntryPoints lists '${specifier}' for ${name}, which is no entry point`,
        );
      } else if (!allowed.some((entry) => packageOf(entry) === packageOf(specifier))) {
        problems.push(
          `packageTestEntryPoints lists '${specifier}' for ${name}, whose allowlist does not name that package`,
        );
      }
    }
  }
  return problems;
};

// Every tsconfig and jsconfig in the repository, as paths relative to `root` with '/' as the separator.
const configFile = /^(ts|js)config.*\.json$/i;
const skippedFolder = /^(node_modules|dist|test-results|playwright-report)$|^\./;
const findTsconfigs = (root: string): string[] => {
  const found = fs
    .readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isFile() && configFile.test(entry.name))
    .map((entry) => entry.name);
  const walk = (relative: string) => {
    for (const entry of fs.readdirSync(path.join(root, relative), { withFileTypes: true })) {
      const entryPath = `${relative}/${entry.name}`;
      if (entry.isDirectory()) {
        if (!skippedFolder.test(entry.name)) walk(entryPath);
      } else if (configFile.test(entry.name)) {
        found.push(entryPath);
      }
    }
  };
  for (const folder of ['packages', 'apps', 'tools']) {
    if (fs.existsSync(path.join(root, folder))) walk(folder);
  }
  return found.sort();
};

// paths and baseUrl make an import resolve to a file the allowlist never sees.
const findPathAliasProblems = (root: string): string[] => {
  const problems: string[] = [];
  for (const file of findTsconfigs(root)) {
    const { config, error } = ts.readConfigFile(path.join(root, file), ts.sys.readFile);
    if (error) {
      problems.push(
        `${file} cannot be read: ${ts.flattenDiagnosticMessageText(error.messageText, ' ')}`,
      );
      continue;
    }
    const options = (config as { compilerOptions?: Record<string, unknown> }).compilerOptions ?? {};
    for (const option of ['paths', 'baseUrl']) {
      if (option in options) problems.push(`${file} sets compilerOptions.${option}`);
    }
  }
  return problems;
};

describe('the repository configuration matches the lint tables', () => {
  it('registers every package and app in eslint.config.js', () => {
    expect(findRegistrationProblems(repoRoot, realTables)).toEqual([]);
  });

  it('exports from each package exactly the entry points of its entryPoints row', () => {
    expect(findExportProblems(repoRoot, realTables)).toEqual([]);
  });

  it('declares in each package.json the dependencies its allowlist allows', () => {
    expect(findDependencyProblems(repoRoot, realTables)).toEqual([]);
  });

  it('lists test-only entry points that exist and that the package may import', () => {
    expect(findTestEntryPointProblems(realTables)).toEqual([]);
  });

  it('allows mediabunny in media and the playground source only, at one range in both manifests', () => {
    const range = (folder: string) =>
      (readManifest(repoRoot, folder)?.dependencies as Record<string, string> | undefined)?.[
        'mediabunny'
      ];
    const allowing = [
      ...Object.entries(realTables.allowedImports)
        .filter(([, allowed]) => allowed.includes('mediabunny'))
        .map(([name]) => `packages/${name}`),
      ...Object.entries(realTables.apps)
        .filter(([, { source }]) => source.includes('mediabunny'))
        .map(([name]) => `apps/${name}`),
    ];

    expect(allowing).toEqual(['packages/media', 'apps/playground']);
    expect(range('packages/media')).toMatch(/^\^\d+\.\d+\.\d+$/);
    expect(range('apps/playground')).toBe(range('packages/media'));
  });

  it('sets neither paths nor baseUrl in any tsconfig', () => {
    expect(findPathAliasProblems(repoRoot)).toEqual([]);
  });

  it('finds the tsconfig files of the root, every package, every app, and the tools', () => {
    const found = findTsconfigs(repoRoot);

    expect(found).toEqual(
      expect.arrayContaining([
        'tsconfig.json',
        'tsconfig.base.json',
        'tsconfig.tools.json',
        'packages/core/tsconfig.json',
        'packages/core/tsconfig.test.json',
        'apps/playground/tsconfig.json',
        'apps/playground/tsconfig.node.json',
      ]),
    );
  });
});

describe('the checks on temporary trees', () => {
  const tables: LintTables = {
    entryPoints: { a: ['@moviemaker/a'], b: ['@moviemaker/b', '@moviemaker/b/extra'] },
    allowedImports: { a: [], b: ['@moviemaker/a'] },
    entryIsolation: [{ package: 'b' }],
    packageTestImports: ['vitest'],
    packageTestEntryPoints: { b: ['@moviemaker/a'] },
    apps: {
      site: {
        source: [],
        unitTest: ['vitest'],
        specs: { golden: [] },
        configs: { 'vite.config': ['vite'] },
      },
    },
  };
  const validFiles = (): Record<string, unknown> => ({
    'package.json': { devDependencies: { vitest: '^1.0.0' } },
    'tsconfig.json': { files: [] },
    'packages/a/package.json': { name: '@moviemaker/a', exports: { '.': './src/index.ts' } },
    'packages/a/tsconfig.json': { compilerOptions: { outDir: 'dist' } },
    'packages/b/package.json': {
      name: '@moviemaker/b',
      exports: { '.': './src/index.ts', './extra': './src/extra/index.ts' },
      dependencies: { '@moviemaker/a': 'workspace:*' },
    },
    'apps/site/package.json': { name: '@moviemaker/site', devDependencies: { vite: '^1.0.0' } },
  });

  const temporary: string[] = [];
  // A value of null removes a file of the valid tree; a string is written as it is, anything else as JSON.
  const makeTree = (changes: Record<string, unknown> = {}) => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'workspace-configuration-'));
    temporary.push(root);
    const files = { ...validFiles(), ...changes };
    for (const [file, content] of Object.entries(files)) {
      if (content === null) continue;
      fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
      fs.writeFileSync(
        path.join(root, file),
        typeof content === 'string' ? content : JSON.stringify(content),
      );
    }
    return root;
  };
  const withPackage = (name: string, changes: Record<string, unknown>) => ({
    [`packages/${name}/package.json`]: {
      ...(validFiles()[`packages/${name}/package.json`] as object),
      ...changes,
    },
  });

  afterEach(() => {
    for (const root of temporary.splice(0)) fs.rmSync(root, { recursive: true, force: true });
  });

  it('finds no problem in the valid tree', () => {
    const root = makeTree();

    expect(findRegistrationProblems(root, tables)).toEqual([]);
    expect(findExportProblems(root, tables)).toEqual([]);
    expect(findDependencyProblems(root, tables)).toEqual([]);
    expect(findTestEntryPointProblems(tables)).toEqual([]);
    expect(findPathAliasProblems(root)).toEqual([]);
  });

  it('reports a test-only entry point that is no entry point, or that the allowlist does not name', () => {
    const bad: LintTables = {
      ...tables,
      packageTestEntryPoints: {
        a: ['@moviemaker/b'],
        b: ['@moviemaker/b/missing', '@moviemaker/a'],
        ghost: ['@moviemaker/a'],
      },
    };

    expect(findTestEntryPointProblems(bad)).toEqual([
      "packageTestEntryPoints lists '@moviemaker/b' for a, whose allowlist does not name that package",
      "packageTestEntryPoints lists '@moviemaker/b/missing' for b, which is no entry point",
      "packageTestEntryPoints lists 'ghost', which is not in allowedImports",
    ]);
  });

  it('counts the third-party names of every spec group of an app', () => {
    const root = makeTree();
    const withSpecs: LintTables = {
      ...tables,
      apps: { site: { ...tables.apps.site!, specs: { golden: ['left-pad'], platform: ['zod'] } } },
    };

    expect(findDependencyProblems(root, withSpecs)).toEqual([
      'apps/site/package.json does not declare left-pad, which its lint allowlist allows',
      'apps/site/package.json does not declare zod, which its lint allowlist allows',
    ]);
  });

  it('reports a package folder missing from a list, and a list entry without a folder', () => {
    const root = makeTree({ 'packages/c/package.json': { name: '@moviemaker/c' } });
    const extra: LintTables = { ...tables, apps: { ...tables.apps, ghost: tables.apps.site! } };

    expect(findRegistrationProblems(root, extra)).toEqual([
      'packages/c is missing from entryPoints in eslint.config.js',
      'packages/c is missing from allowedImports in eslint.config.js',
      "apps in eslint.config.js lists 'ghost', which is no folder under apps/",
    ]);
  });

  it('reports an app folder missing from apps', () => {
    const root = makeTree({ 'apps/other/package.json': { name: '@moviemaker/other' } });

    expect(findRegistrationProblems(root, tables)).toEqual([
      'apps/other is missing from apps in eslint.config.js',
    ]);
  });

  it('reports a package with several entry points and no entryIsolation row', () => {
    const root = makeTree();

    expect(findRegistrationProblems(root, { ...tables, entryIsolation: [] })).toEqual([
      'b has several entry points but no row in entryIsolation in eslint.config.js',
    ]);
  });

  it('reports an entry point redirected to another file', () => {
    const root = makeTree(
      withPackage('b', {
        exports: { '.': './src/extra/index.ts', './extra': './src/extra/index.ts' },
      }),
    );

    expect(findExportProblems(root, tables)).toEqual([
      `packages/b/package.json maps '.' to "./src/extra/index.ts", expected "./src/index.ts"`,
    ]);
  });

  it('reports an entry point mapped through conditions', () => {
    const root = makeTree(withPackage('a', { exports: { '.': { default: './src/index.ts' } } }));

    expect(findExportProblems(root, tables)).toEqual([
      `packages/a/package.json maps '.' to {"default":"./src/index.ts"}, expected "./src/index.ts"`,
    ]);
  });

  it('reports an export that entryPoints does not list, and one it lists but is not exported', () => {
    const root = makeTree({
      ...withPackage('a', { exports: { '.': './src/index.ts', './hidden': './src/hidden.ts' } }),
      ...withPackage('b', { exports: { '.': './src/index.ts' } }),
    });

    expect(findExportProblems(root, tables)).toEqual([
      `packages/a/package.json exports './hidden', which entryPoints does not list`,
      `packages/b/package.json does not export './extra', which entryPoints lists`,
    ]);
  });

  it('reports a package without an exports object or with the wrong name', () => {
    const root = makeTree({
      ...withPackage('a', { exports: undefined, name: '@moviemaker/other' }),
    });

    expect(findExportProblems(root, tables)).toEqual([
      `packages/a/package.json is named '@moviemaker/other', expected '@moviemaker/a'`,
      'packages/a/package.json has no exports object',
    ]);
  });

  it('reports a workspace dependency that the allowlist refuses', () => {
    const root = makeTree(withPackage('a', { dependencies: { '@moviemaker/b': 'workspace:*' } }));

    expect(findDependencyProblems(root, tables)).toEqual([
      'packages/a/package.json declares @moviemaker/b, which its lint allowlist does not allow',
    ]);
  });

  it('accepts a third-party package that the allowlist names and package.json declares', () => {
    const root = makeTree(withPackage('a', { dependencies: { zod: '^4.0.0' } }));
    const withZod: LintTables = {
      ...tables,
      allowedImports: { ...tables.allowedImports, a: ['zod'] },
    };

    expect(findDependencyProblems(root, withZod)).toEqual([]);
  });

  it('reports a third-party package that the allowlist names but package.json does not declare', () => {
    const root = makeTree();
    const withZod: LintTables = {
      ...tables,
      allowedImports: { ...tables.allowedImports, a: ['zod'] },
    };

    expect(findDependencyProblems(root, withZod)).toEqual([
      'packages/a/package.json does not declare zod, which its lint allowlist allows',
    ]);
  });

  it('counts the package of a third-party subpath in an allowlist', () => {
    const root = makeTree(withPackage('a', { dependencies: { zod: '^4.0.0' } }));
    const withSubpath: LintTables = {
      ...tables,
      allowedImports: { ...tables.allowedImports, a: ['zod/v4'] },
    };

    expect(findDependencyProblems(root, withSubpath)).toEqual([]);
  });

  it('still reports a third-party package that the allowlist of that package does not name', () => {
    const root = makeTree({
      ...withPackage('a', { dependencies: { zod: '^4.0.0' } }),
      ...withPackage('b', {
        dependencies: { '@moviemaker/a': 'workspace:*', zod: '^4.0.0' },
      }),
    });
    const withZod: LintTables = {
      ...tables,
      allowedImports: { ...tables.allowedImports, a: ['zod'] },
    };

    expect(findDependencyProblems(root, withZod)).toEqual([
      'packages/b/package.json declares zod, which its lint allowlist does not allow',
    ]);
  });

  it('reports an allowlisted workspace package missing from package.json', () => {
    const root = makeTree(withPackage('b', { dependencies: {} }));

    expect(findDependencyProblems(root, tables)).toEqual([
      'packages/b/package.json does not declare @moviemaker/a, which its lint allowlist allows',
    ]);
  });

  it('reports a third-party dependency in a package and in an app that the allowlist refuses', () => {
    const root = makeTree({
      ...withPackage('a', { dependencies: { react: '^1.0.0' } }),
      'apps/site/package.json': { devDependencies: { vite: '^1.0.0', 'left-pad': '^1.0.0' } },
    });

    expect(findDependencyProblems(root, tables)).toEqual([
      'packages/a/package.json declares react, which its lint allowlist does not allow',
      'apps/site/package.json declares left-pad, which its lint allowlist does not allow',
    ]);
  });

  it('reports an app third-party package that its allowlist allows but nothing declares', () => {
    const root = makeTree({ 'apps/site/package.json': { name: '@moviemaker/site' } });

    expect(findDependencyProblems(root, tables)).toEqual([
      'apps/site/package.json does not declare vite, which its lint allowlist allows',
    ]);
  });

  it('allows an app to declare a package but does not require it', () => {
    const root = makeTree({
      'apps/site/package.json': {
        devDependencies: { vite: '^1.0.0' },
        dependencies: { '@moviemaker/b': 'workspace:*' },
      },
    });

    expect(findDependencyProblems(root, tables)).toEqual([]);
  });

  it('accepts @types/react in an app whose source allows react, and does not require it', () => {
    const withReact: LintTables = {
      ...tables,
      apps: { site: { ...tables.apps.site!, source: ['react', 'react-dom/client'] } },
    };
    const declared = (devDependencies: Record<string, string>) =>
      makeTree({
        'apps/site/package.json': {
          dependencies: { react: '^1.0.0', 'react-dom': '^1.0.0' },
          devDependencies: { vite: '^1.0.0', ...devDependencies },
        },
      });

    expect(
      findDependencyProblems(
        declared({ '@types/react': '^1.0.0', '@types/react-dom': '^1.0.0' }),
        withReact,
      ),
    ).toEqual([]);
    expect(findDependencyProblems(declared({}), withReact)).toEqual([]);
  });

  it('accepts the types of a package that the allowlist of a package names', () => {
    const root = makeTree(
      withPackage('a', {
        dependencies: { react: '^1.0.0' },
        devDependencies: { '@types/react': '1' },
      }),
    );
    const withReact: LintTables = {
      ...tables,
      allowedImports: { ...tables.allowedImports, a: ['react'] },
    };

    expect(findDependencyProblems(root, withReact)).toEqual([]);
  });

  it('accepts the types of a scoped package as @types/<scope>__<name>', () => {
    const root = makeTree(
      withPackage('a', {
        dependencies: { '@scope/lib': '^1.0.0' },
        devDependencies: { '@types/scope__lib': '1' },
      }),
    );
    const withScoped: LintTables = {
      ...tables,
      allowedImports: { ...tables.allowedImports, a: ['@scope/lib'] },
    };

    expect(findDependencyProblems(root, withScoped)).toEqual([]);
  });

  it('reports @types/left-pad when nothing allows left-pad, in an app and in a package', () => {
    const root = makeTree({
      ...withPackage('a', { devDependencies: { '@types/left-pad': '1' } }),
      'apps/site/package.json': { devDependencies: { vite: '^1.0.0', '@types/left-pad': '1' } },
    });

    expect(findDependencyProblems(root, tables)).toEqual([
      'packages/a/package.json declares @types/left-pad, which its lint allowlist does not allow',
      'apps/site/package.json declares @types/left-pad, which its lint allowlist does not allow',
    ]);
  });

  it('reports @types/react in a package that does not allow react', () => {
    const root = makeTree(withPackage('a', { devDependencies: { '@types/react': '1' } }));
    const reactInB: LintTables = {
      ...tables,
      allowedImports: { ...tables.allowedImports, b: ['@moviemaker/a', 'react'] },
    };

    expect(findDependencyProblems(root, reactInB)).toEqual([
      'packages/a/package.json declares @types/react, which its lint allowlist does not allow',
      'packages/b/package.json does not declare react, which its lint allowlist allows',
    ]);
  });

  it('reports an app dependency that only its source allowlist names when nothing declares it', () => {
    const root = makeTree();
    const withReact: LintTables = {
      ...tables,
      apps: { site: { ...tables.apps.site!, source: ['react'] } },
    };

    expect(findDependencyProblems(root, withReact)).toEqual([
      'apps/site/package.json does not declare react, which its lint allowlist allows',
    ]);
  });

  it.each([
    [
      'packages/b/tsconfig.json',
      { compilerOptions: { paths: { '@moviemaker/a': ['../a/x.ts'] } } },
      'paths',
    ],
    ['packages/a/tsconfig.test.json', { compilerOptions: { baseUrl: '.' } }, 'baseUrl'],
    ['apps/site/tsconfig.node.json', { compilerOptions: { paths: {} } }, 'paths'],
    ['tsconfig.tools.json', { compilerOptions: { paths: {} } }, 'paths'],
    ['tools/lint/tsconfig.json', { compilerOptions: { baseUrl: '.' } }, 'baseUrl'],
    ['packages/a/src/TSCONFIG.json', { compilerOptions: { baseUrl: '.' } }, 'baseUrl'],
  ])('reports %s that sets %s', (file, config, option) => {
    const root = makeTree({ [file]: config });

    expect(findPathAliasProblems(root)).toEqual([`${file} sets compilerOptions.${option}`]);
  });

  it('reads a tsconfig with comments and trailing commas', () => {
    const root = makeTree({
      'packages/a/tsconfig.json': `{\n  // alias\n  "compilerOptions": { "paths": { "x": ["y"], }, },\n}`,
    });

    expect(findPathAliasProblems(root)).toEqual([
      'packages/a/tsconfig.json sets compilerOptions.paths',
    ]);
  });

  it('skips tsconfig files in node_modules and generated folders', () => {
    const root = makeTree({
      'packages/a/node_modules/x/tsconfig.json': { compilerOptions: { paths: {} } },
      'packages/a/dist/tsconfig.json': { compilerOptions: { paths: {} } },
    });

    expect(findPathAliasProblems(root)).toEqual([]);
  });
});
