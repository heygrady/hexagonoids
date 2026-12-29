import solid from '@solidjs/vite-plugin'
import { defineConfig } from 'vite-plus'

import { packTasks } from '../../pack.config.ts'

// For the tests and the task runner. Astro does not read this file: the site's own Vite settings
// are in astro.config.js.
export default defineConfig({
  plugins: [solid({ refresh: false })],
  resolve: {
    dedupe: ['tone', 'solid-js', '@solidjs/web', 'standardized-audio-context'],
  },
  run: packTasks('apps/hexagonoids', {
    command: 'astro build',
    input: ['public/**', 'astro.config.js', 'tsconfig.json'],
    dependencyInput: 'dist/**',
    output: ['dist/**', '.vercel/output/**', '.astro/**'],
    env: ['LOCAL_TELEMETRY'],
  }),
  test: {
    environment: 'jsdom',
    setupFiles: [
      './test/helpers/setupTests.ts',
      './test/helpers/noDiagnostics.ts',
    ],
    // Its files import each other without `.js`, which Node does not accept.
    server: {
      deps: { inline: ['quickhull3d', '@heygrady/solid-tone'] },
    },
  },
})
