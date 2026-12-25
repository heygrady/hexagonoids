/**
 * EXPERIMENT, to be removed. Builds the two pages outside the site. From the root of the repo, after
 * `yarn build:packages`, once with PAGE=today and once with PAGE=lite:
 *
 *   PAGE=lite node node_modules/vite/bin/vite.js build apps/hexagonoids/src/experiments/babylon-lite
 */

import { fileURLToPath } from 'node:url'

import solid from '@solidjs/vite-plugin'
import { defineConfig, type Plugin } from 'vite'

const here = fileURLToPath(new URL('.', import.meta.url))

/** Babylon.js names things with Math.random. Keep that apart from the random numbers of the game. */
const ownIds: Plugin = {
  name: 'own-ids',
  transform: (code, id) =>
    /Misc\/guid(\.pure)?\.js$/.test(id)
      ? code.replaceAll(
          'Math.random()',
          '(globalThis.clock?.real ?? Math).random()'
        )
      : undefined,
}

const page = process.env.PAGE === 'today' ? 'today' : 'lite'

export default defineConfig({
  root: here,
  base: './',
  plugins: [solid(), ownIds],
  resolve: {
    // The Lite page has no Babylon.js in it at all: the engine package gets the small maths instead.
    alias:
      page === 'lite'
        ? [
            {
              find: /^@babylonjs\/core\/Maths\/math\.vector(\.js)?$/,
              replacement: `${here}maths.ts`,
            },
          ]
        : [],
  },
  build: {
    outDir: `${here}../../../dist/babylon-lite/${page}`,
    emptyOutDir: true,
    target: 'esnext',
    sourcemap: true,
    rolldownOptions: { input: `${here}${page}.html` },
  },
})
