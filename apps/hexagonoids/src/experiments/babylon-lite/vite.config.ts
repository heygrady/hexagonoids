/**
 * EXPERIMENT, to be removed. Builds the three pages outside the site. From the root of the repo, after
 * `yarn build:packages`, once each with PAGE=today, PAGE=lite and PAGE=both:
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

const { PAGE: page = 'lite' } = process.env

/** On the page with both, `Shadow.tsx` stands in for the sounds of the game. */
const shadow: Plugin = {
  name: 'shadow',
  enforce: 'pre',
  resolveId: (source, importer) =>
    page === 'both' &&
    source === './sound' &&
    importer?.endsWith('/HexagonoidsCanvas.tsx')
      ? `${here}Shadow.tsx`
      : undefined,
}

export default defineConfig({
  root: here,
  base: './',
  plugins: [shadow, solid(), ownIds],
  build: {
    outDir: `${here}../../../dist/babylon-lite/${page}`,
    emptyOutDir: true,
    target: 'esnext',
    sourcemap: true,
    rolldownOptions: { input: `${here}${page}.html` },
  },
})
