import solid from 'eslint-plugin-solid/configs/v2'
import { defineConfig } from 'vite-plus'

export default defineConfig({
  fmt: {
    // Written by hand (Markdown, YAML), by a tool (Yarn) or recorded (fixtures).
    ignorePatterns: [
      '.yarn/**',
      '**/*.md',
      '**/*.{yml,yaml}',
      '**/fixtures/**/*.json',
    ],
    printWidth: 80,
    semi: false,
    singleQuote: true,
    trailingComma: 'es5',
    sortPackageJson: false,
    // As Biome did: sort within each block of imports, and leave the blocks alone.
    sortImports: { newlinesBetween: false, partitionByNewline: true },
  },
  lint: {
    ignorePatterns: ['.yarn/**'],
    plugins: ['typescript', 'unicorn', 'oxc', 'import'],
    options: { typeAware: true, typeCheck: true },
    // Solid writes `for` and not `htmlFor`.
    settings: {
      ...solid.settings,
      'jsx-a11y': { attributes: { for: ['for'] } },
    },
    rules: {
      // Biome's recommended rules that are not on by default here.
      'array-callback-return': 'error',
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      'no-fallthrough': 'error',
      'no-prototype-builtins': 'error',
      'no-redeclare': 'error',
      'no-useless-constructor': 'error',
      'no-var': 'error',
      'typescript/no-this-alias': 'error',
      'unicorn/prefer-node-protocol': 'error',
      // The ones that were a warning.
      'no-unused-vars': [
        'warn',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          caughtErrorsIgnorePattern: '^_',
        },
      ],
      'prefer-const': 'warn',
      'typescript/consistent-type-imports': [
        'warn',
        { disallowTypeAnnotations: false },
      ],
      'typescript/no-explicit-any': 'warn',
      'typescript/no-non-null-assertion': 'warn',
      'typescript/no-empty-object-type': 'warn',
      // On by default here, and against how this code is written: hot paths preallocate arrays.
      'unicorn/no-new-array': 'off',
      // Its automatic fix can change what the code does, and `yarn format` applies it.
      'typescript/prefer-optional-chain': 'off',
    },
    overrides: [
      {
        files: ['apps/**/*.tsx'],
        plugins: ['jsx-a11y'],
      },
      {
        // The code that uses Solid. A mistake that breaks reactivity must not hide among warnings.
        files: ['apps/hexagonoids/**/*.{ts,tsx}'],
        jsPlugins: ['eslint-plugin-solid'],
        rules: {
          ...solid.rules,
          // A frame callback reads the newest values, like an event handler.
          'solid/reactivity': [
            'error',
            { customReactiveFunctions: ['onTick', 'onPicture'] },
          ],
        },
      },
      {
        // These are for any project, and will move to a repository of their own.
        files: ['packages/{telemetry,astro-telemetry}/**'],
        rules: {
          'no-restricted-imports': [
            'error',
            {
              patterns: [
                {
                  group: ['@heygrady/*', '!@heygrady/telemetry'],
                  message: 'The general packages know nothing of the game.',
                },
              ],
            },
          ],
        },
      },
      {
        files: ['**/*.test.{ts,tsx}'],
        plugins: ['vitest'],
        rules: {
          'typescript/unbound-method': 'off',
          'vitest/no-conditional-expect': 'off',
          'vitest/no-disabled-tests': 'off',
          'vitest/require-mock-type-parameters': 'off',
        },
      },
    ],
  },
  staged: {
    '*.{js,cjs,mjs,ts,tsx,css,json,jsonc,astro}':
      'vp check --fix --no-error-on-unmatched-pattern',
  },
  test: { projects: ['{apps,packages}/*/vite.config.ts'] },
})
