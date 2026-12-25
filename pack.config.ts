import { readFileSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'

import type { UserConfig } from 'vite-plus'
import type { UserConfig as PackConfig } from 'vite-plus/pack'

// Every source file, so the build has one output file for each.
const entry = ['src/**/*.{ts,js}', '!src/**/*.d.ts']

const shared: PackConfig = {
  root: 'src',
  entry,
  unbundle: true,
  // hexagonoids-demo loads its own entry points by name in its workers.
  deps: { neverBundle: /^@heygrady\// },
  platform: 'node',
  target: 'node20',
  report: false,
  logLevel: 'warn',
  failOnWarn: true,
  // Printed on every build with TypeScript 7.
  suppressWarnings: 'TypeScript 7.0 does not yet have a stable API',
  outExtensions: () => ({ js: '.js', dts: '.d.ts' }),
}

/**
 * The build of every package: `dist/esm`, `dist/cjs` and the declarations in `dist/types`.
 * `esmOnly` names the source files that cannot be CommonJS, such as a script with a top-level
 * `await`.
 */
export function libraryBuild(esmOnly: string[] = []): PackConfig[] {
  return [
    {
      ...shared,
      format: 'esm',
      outDir: 'dist/esm',
      sourcemap: true,
      dts: false,
    },
    {
      ...shared,
      entry: [...entry, ...esmOnly.map((file) => `!${file}`)],
      format: 'cjs',
      outDir: 'dist/cjs',
      sourcemap: true,
      dts: false,
      plugins: [
        {
          // `require('quick-lru')` returns an ES module. The default import is its `default`,
          // and not the module itself, which is what this flag asks for.
          name: 'default-import-of-es-module',
          renderChunk: (code) => ({
            code: code.replace(/(__toESM\(\w+), 1\)/g, '$1, 0)'),
            map: null, // the text keeps its length
          }),
        },
      ],
      hooks: {
        // The packages are ES modules, so the CommonJS folder has to say what it holds.
        'build:done': async ({ options }) => {
          await writeFile(
            join(options.outDir, 'package.json'),
            '{ "type": "commonjs", "main": "./index.js" }\n'
          )
        },
      },
    },
    {
      ...shared,
      format: 'esm',
      outDir: 'dist/types',
      dts: { emitDtsOnly: true },
    },
  ]
}

const scope = '@heygrady/'

/** The workspace packages that the one in `directory` depends on, directly or through another. */
function workspaceDependencies(directory: string, found = new Set<string>()) {
  const manifest = JSON.parse(
    readFileSync(join(import.meta.dirname, directory, 'package.json'), 'utf8')
  ) as Record<string, Record<string, string> | undefined>
  for (const [dependency, range] of Object.entries({
    ...manifest.dependencies,
    ...manifest.devDependencies,
    ...manifest.peerDependencies,
  })) {
    const name = dependency.slice(scope.length)
    if (range.startsWith('workspace:') && !found.has(name)) {
      found.add(name)
      workspaceDependencies(join('packages', name), found)
    }
  }
  return found
}

interface PackTask {
  command: string
  /** What the command reads in its own folder, besides `src` and the manifest. */
  input: string[]
  /** What it reads in the `dist` of the workspace packages it depends on. */
  dependencyInput: string
  output: string[]
}

/**
 * The `pack` task of one workspace: builds its workspace dependencies, then the workspace, and
 * replays the last build when nothing changed.
 *
 * The inputs are listed because the automatic ones miss what the TypeScript compiler reads. A
 * changed type in a dependency then left old declarations here.
 */
export function packTasks(
  directory: string,
  { command, input, dependencyInput, output }: PackTask = {
    command: 'vp pack',
    input: ['tsconfig.json', 'vite.config.ts'],
    dependencyInput: 'dist/**/*.d.ts',
    output: ['dist/**'],
  }
): NonNullable<UserConfig['run']> {
  const workspace = (pattern: string) => ({
    pattern,
    base: 'workspace' as const,
  })
  return {
    tasks: {
      pack: {
        command,
        dependsOn: [
          {
            task: 'pack',
            from: ['dependencies', 'devDependencies', 'peerDependencies'],
          },
        ],
        cache: {
          input: [
            'src/**',
            'package.json',
            ...input,
            ...['pack.config.ts', 'tsconfig.base.json', 'yarn.lock'].map(
              workspace
            ),
            ...[...workspaceDependencies(directory)].map((dependency) =>
              workspace(`packages/${dependency}/${dependencyInput}`)
            ),
          ],
          output,
        },
      },
    },
  }
}
