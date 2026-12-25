import fs from 'node:fs';
import path from 'node:path';

import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

// TypeScript enforces only the edges between packages (project references) and core's lib without DOM.
// ESLint alone enforces the rest: for every package and app, an allowlist of exact specifiers (architecture section 4).
// A specifier that is not on the list fails, so adding any dependency is an explicit edit here, which needs approval (AGENTS.md).
// Every listed specifier is compared exactly: no case folding, subpath, query, or '..' segment is accepted.

// The entry points of each package (its package.json exports). Only these can be imported by name.
const entryPoints = {
  core: ['@moviemaker/core'],
  platform: [
    '@moviemaker/platform',
    '@moviemaker/platform/browser',
    '@moviemaker/platform/testing',
  ],
  fonts: ['@moviemaker/fonts'],
  engine: ['@moviemaker/engine', '@moviemaker/engine/catalog'],
  audio: ['@moviemaker/audio'],
  media: ['@moviemaker/media'],
  'app-state': ['@moviemaker/app-state'],
  'ui-kit': ['@moviemaker/ui-kit'],
};
// Besides its own entry points, each package may import only these specifiers: @moviemaker entry points of other packages
// and the third-party packages approved for it ('zod' for core, 'mediabunny' for media). Its package.json declares the third-party ones.
const allowedImports = {
  core: ['zod'],
  platform: [],
  fonts: [],
  // Only the platform interfaces (package root), never '@moviemaker/platform/browser' or another implementation.
  // fonts: the engine loads the bundled font set into its worker (Phase 0 Q0.9).
  engine: ['@moviemaker/core', '@moviemaker/platform', '@moviemaker/fonts'],
  audio: ['@moviemaker/core', '@moviemaker/platform'],
  media: ['@moviemaker/core', '@moviemaker/platform', 'mediabunny'],
  'app-state': [
    '@moviemaker/core',
    '@moviemaker/engine',
    '@moviemaker/engine/catalog',
    '@moviemaker/audio',
    '@moviemaker/media',
    '@moviemaker/platform',
  ],
  // Only app-state, the engine's preset catalog metadata (never the renderer), and fonts for font pickers (Q0.9).
  'ui-kit': ['@moviemaker/app-state', '@moviemaker/engine/catalog', '@moviemaker/fonts'],
};
// Entry point isolation: a package's entry points must not reach each other internally, by relative path or by its own name.
// Each row says: files of `from` may not import `to`. A part is a folder of the package, or a folder minus one subfolder.
// The reverse direction is not listed, so it stays allowed. A future package adds a row here and nothing else.
const entryIsolation = [
  {
    package: 'platform',
    from: { folder: 'src', except: 'src/browser' },
    to: { folder: 'src/browser', names: ['@moviemaker/platform/browser'] },
    reason:
      'the platform root must not reach the browser implementation, so only apps import it (S1, Q0.12)',
  },
  {
    package: 'platform',
    from: { folder: 'src', except: 'src/testing' },
    to: { folder: 'src/testing', names: ['@moviemaker/platform/testing'] },
    reason:
      'the platform root and browser implementation must not reach the test fakes (Phase 3 Q3.10)',
  },
  {
    package: 'engine',
    from: { folder: 'src/catalog' },
    to: { folder: 'src', except: 'src/catalog', names: ['@moviemaker/engine'] },
    reason: 'the engine catalog must not reach the renderer or the engine root (S1, Q0.12)',
  },
];
// Package source imports no Node specifier and no third-party one that allowedImports does not list; only tests import 'vitest'.
const packageTestImports = ['vitest'];
// Entry points a package may import in its tests only, never in its source.
const packageTestEntryPoints = {
  engine: ['@moviemaker/platform/testing'],
  audio: ['@moviemaker/platform/testing'],
  media: ['@moviemaker/platform/testing'],
  'app-state': ['@moviemaker/platform/testing'],
};

// Apps may import every entry point of every package, and each lists its own third-party specifiers.
const everyEntryPoint = Object.values(entryPoints).flat();
// `source` is every TypeScript file of the app that no other group below claims.
const apps = {
  playground: {
    source: ['react', 'react-dom/client', 'mediabunny'],
    unitTest: ['vitest'],
    // One lint group per folder tests/<key>/.
    specs: {
      golden: ['@playwright/test', 'node:fs', 'node:path', 'node:zlib'],
      platform: ['@playwright/test'],
      media: ['@playwright/test', 'node:fs', 'node:path'],
      'export-memory': ['@playwright/test', 'node:fs', 'node:path', 'node:child_process'],
    },
    configs: {
      'vite.config': ['vite'],
      'playwright.config': ['@playwright/test'],
      'playwright.fixtures.config': ['@playwright/test'],
      'playwright.benchmark.config': ['@playwright/test'],
      'playwright.export-memory.config': ['@playwright/test'],
    },
  },
};

// Read by tools/lint/workspace-configuration.test.ts; ESLint itself uses only the default export.
export {
  entryPoints,
  allowedImports,
  entryIsolation,
  packageTestImports,
  packageTestEntryPoints,
  apps,
};

const tsExtensions = 'ts,tsx,mts,cts';
const allExtensions = `${tsExtensions},js,jsx,mjs,cjs`;

const staticValue = (node) => {
  if (node?.type === 'Literal' && typeof node.value === 'string') return node.value;
  if (node?.type === 'TemplateLiteral' && node.expressions.length === 0) {
    return node.quasis[0].value.cooked;
  }
  return undefined;
};

// The path with symlinks resolved, using the nearest existing ancestor for a path that does not exist yet.
const realPath = (target) => {
  let rest = '';
  let current = target;
  for (;;) {
    try {
      return path.join(fs.realpathSync(current), rest);
    } catch {
      const parent = path.dirname(current);
      if (parent === current) return target;
      rest = path.join(path.basename(current), rest);
      current = parent;
    }
  }
};

const isInside = (root, target) => {
  const relative = path.relative(root, target);
  return relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
};

// Calls check(node, specifier) for every import form: static, export-from, import(), import type, import x = require(), require().
const visitImportForms = (check) => ({
  ImportDeclaration: (node) => check(node.source, staticValue(node.source)),
  ExportAllDeclaration: (node) => check(node.source, staticValue(node.source)),
  ExportNamedDeclaration: (node) => node.source && check(node.source, staticValue(node.source)),
  ImportExpression: (node) => check(node.source, staticValue(node.source)),
  TSImportType: (node) => check(node, staticValue(node.source)),
  TSExternalModuleReference: (node) => check(node.expression, staticValue(node.expression)),
  CallExpression: (node) => {
    if (node.callee.type === 'Identifier' && node.callee.name === 'require') {
      check(node.arguments[0] ?? node, staticValue(node.arguments[0]));
    }
  },
});

const packageBoundary = {
  meta: {
    type: 'problem',
    schema: [
      {
        type: 'object',
        properties: {
          root: { type: 'string' },
          name: { type: 'string' },
          allowed: { type: 'array', items: { type: 'string' } },
          inside: { type: 'string' },
        },
        required: ['root', 'name', 'allowed'],
        additionalProperties: false,
      },
    ],
    messages: {
      leavesRoot:
        "'{{specifier}}' reaches outside {{scope}}; a relative path stays inside it, and another package is imported by its @moviemaker name (architecture section 4).",
      throughNodeModules:
        "'{{specifier}}' goes through a node_modules folder; import by package name instead (architecture section 4).",
      notAllowed:
        "{{name}} may import only: {{allowed}} (architecture section 4); got '{{specifier}}'.",
    },
  },
  create(context) {
    const { root, name, allowed, inside } = context.options[0];
    // Paths must stay in `inside` (a subfolder of root) when it is given, else anywhere in root.
    const limit = inside ? path.resolve(root, inside) : root;
    const realLimit = realPath(limit);
    const scope = inside ? `${name}/${inside}` : name;
    const check = (node, rawSpecifier) => {
      if (typeof rawSpecifier !== 'string') return;
      // A backslash is a separator on Windows only; treat it as one everywhere so the rule never depends on the host.
      const specifier = rawSpecifier.replaceAll('\\', '/');
      const data = {
        specifier: rawSpecifier,
        name,
        scope,
        allowed: allowed.join(', ') || 'nothing',
      };
      if (specifier.startsWith('.') || specifier.startsWith('/')) {
        if (specifier.split('/').includes('node_modules')) {
          context.report({ node, messageId: 'throughNodeModules', data });
          return;
        }
        const target = path.resolve(path.dirname(context.filename), specifier);
        if (!isInside(limit, target) || !isInside(realLimit, realPath(target))) {
          context.report({ node, messageId: 'leavesRoot', data });
        }
        return;
      }
      if (!allowed.includes(specifier)) context.report({ node, messageId: 'notAllowed', data });
    };
    return visitImportForms(check);
  },
};

// Reports an import that reaches `target` (a folder, minus an optional subfolder, or one of its package names).
// Each option is one row; a row with `from` applies only to files of that part, so several rows can cover one file.
const entryIsolationRule = {
  meta: {
    type: 'problem',
    schema: {
      type: 'array',
      minItems: 1,
      items: {
        type: 'object',
        properties: {
          from: {
            type: 'object',
            properties: { folder: { type: 'string' }, except: { type: 'string' } },
            required: ['folder'],
            additionalProperties: false,
          },
          target: {
            type: 'object',
            properties: {
              folder: { type: 'string' },
              except: { type: 'string' },
              names: { type: 'array', items: { type: 'string' } },
            },
            required: ['folder', 'names'],
            additionalProperties: false,
          },
          reason: { type: 'string' },
        },
        required: ['target', 'reason'],
        additionalProperties: false,
      },
    },
    messages: { crossesEntryPoints: "{{reason}} (architecture section 4); got '{{specifier}}'." },
  },
  create(context) {
    const within = (folder, except, file) =>
      isInside(folder, file) && !(except && isInside(except, file));
    const inPart = (part, file) =>
      within(part.folder, part.except, file) ||
      within(realPath(part.folder), part.except && realPath(part.except), realPath(file));
    const rows = context.options.filter(({ from }) => !from || inPart(from, context.filename));
    const check = (node, rawSpecifier) => {
      if (typeof rawSpecifier !== 'string') return;
      const specifier = rawSpecifier.replaceAll('\\', '/');
      const isPath = specifier.startsWith('.') || specifier.startsWith('/');
      for (const { target, reason } of rows) {
        const hit = isPath
          ? inPart(target, path.resolve(path.dirname(context.filename), specifier))
          : target.names.includes(specifier);
        if (hit) {
          context.report({
            node,
            messageId: 'crossesEntryPoints',
            data: { reason, specifier: rawSpecifier },
          });
        }
      }
    };
    return visitImportForms(check);
  },
};

// A directive could pull in the DOM or Node types, or a file from another package, without an import.
const noDirectives = ['error', { lib: 'never', path: 'never', types: 'never' }];

const boundaryRules = (kind, directory, name, allowed, inside) => ({
  'moviemaker/package-boundary': [
    'error',
    {
      root: path.resolve(import.meta.dirname, directory, name),
      name: `${kind}/${name}`,
      allowed,
      ...(inside && { inside }),
    },
  ],
});

// Inline comments cannot switch the rule off in the code it protects.
const guarded = {
  plugins: {
    moviemaker: {
      rules: { 'package-boundary': packageBoundary, 'entry-isolation': entryIsolationRule },
    },
  },
  linterOptions: { noInlineConfig: true },
};

// A `@jsxImportSource` pragma makes compiled JSX import '<x>/jsx-runtime', which no allowlist sees (Phase 2 Q2.10).
const noJsxImportSourcePragma = {
  ...guarded,
  files: [`packages/**/*.{${allExtensions}}`, `apps/**/*.{${allExtensions}}`],
  rules: {
    'no-warning-comments': ['error', { terms: ['@jsxImportSource'], location: 'anywhere' }],
  },
};

// Later entries override earlier ones for the files they match: source, then tests, then app-specific files.
const dependencyRules = [
  noJsxImportSourcePragma,
  ...Object.keys(allowedImports).flatMap((name) => {
    const root = `packages/${name}`;
    const allowed = [...entryPoints[name], ...allowedImports[name]];
    const rules = (bare, inside) =>
      boundaryRules('packages', 'packages', name, [...allowed, ...bare], inside);
    const testImports = [...packageTestImports, ...(packageTestEntryPoints[name] ?? [])];
    return [
      {
        ...guarded,
        files: [`${root}/**/*.{${tsExtensions}}`, `${root}/{src,tests}/**/*.{${allExtensions}}`],
        rules: { ...rules([]), '@typescript-eslint/triple-slash-reference': noDirectives },
      },
      {
        ...guarded,
        files: [`${root}/**/*.test.{${allExtensions}}`, `${root}/tests/**/*.{${allExtensions}}`],
        rules: rules(testImports),
      },
      // Under src/ a relative path stays in src/, tests included (Phase 0 Q0.13).
      {
        ...guarded,
        files: [`${root}/src/**/*.{${allExtensions}}`],
        rules: rules([], 'src'),
      },
      {
        ...guarded,
        files: [`${root}/src/**/*.test.{${allExtensions}}`],
        rules: rules(testImports, 'src'),
      },
      // Outside src/ (tests/, package root) the entry points are reached by package name only, so isolation applies.
      {
        ...guarded,
        files: [`${root}/**/*.{${allExtensions}}`],
        ignores: [`${root}/src/**`],
        rules: {
          'moviemaker/entry-isolation': [
            'error',
            {
              target: { folder: path.resolve(import.meta.dirname, root, 'src'), names: [] },
              reason:
                'files outside src/ may import their package only by its @moviemaker name, not by a path into src/ (Q0.13)',
            },
          ],
        },
      },
    ];
  }),
  // Rows of one package share a block: ESLint keeps only the last options for a rule, so a file in two rows needs both.
  ...[...new Set(entryIsolation.map((row) => row.package))].map((name) => {
    const root = path.resolve(import.meta.dirname, 'packages', name);
    const rows = entryIsolation
      .filter((row) => row.package === name)
      .map(({ from, to, reason }) => ({
        from: {
          folder: path.resolve(root, from.folder),
          ...(from.except && { except: path.resolve(root, from.except) }),
        },
        target: {
          folder: path.resolve(root, to.folder),
          ...(to.except && { except: path.resolve(root, to.except) }),
          names: to.names,
        },
        reason,
      }));
    return {
      ...guarded,
      files: [`packages/${name}/src/**/*.{${allExtensions}}`],
      rules: { 'moviemaker/entry-isolation': ['error', ...rows] },
    };
  }),
  ...Object.entries(apps).flatMap(([name, { source, unitTest, specs, configs }]) => {
    const root = `apps/${name}`;
    const rules = (bare) => boundaryRules('apps', 'apps', name, [...everyEntryPoint, ...bare]);
    return [
      {
        ...guarded,
        files: [`${root}/**/*.{${tsExtensions}}`, `${root}/{src,tests}/**/*.{${allExtensions}}`],
        rules: { ...rules(source), '@typescript-eslint/triple-slash-reference': noDirectives },
      },
      { ...guarded, files: [`${root}/**/*.test.{${allExtensions}}`], rules: rules(unitTest) },
      ...Object.entries(specs).map(([folder, bare]) => ({
        ...guarded,
        files: [`${root}/tests/${folder}/**/*.{${allExtensions}}`],
        rules: rules(bare),
      })),
      ...Object.entries(configs).map(([file, bare]) => ({
        ...guarded,
        files: [`${root}/${file}.{${allExtensions}}`],
        rules: rules(bare),
      })),
    ];
  }),
];

export default defineConfig(
  // Anchored to package and app roots: a dist, test-results, or playwright-report folder inside src is still linted.
  globalIgnores([
    'dist/**',
    'packages/*/dist/**',
    'apps/*/dist/**',
    'apps/*/playwright-report/**',
    'apps/*/test-results/**',
    'docs/**',
    'prototypes/**',
  ]),
  js.configs.recommended,
  tseslint.configs.recommended,
  ...dependencyRules,
);
