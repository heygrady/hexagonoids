import { fileURLToPath } from 'node:url'

import { defineConfig } from 'vite-plus'

// The tests that need a browser. They are not part of `yarn test`: run `yarn test:browser`.
export default defineConfig({
  test: {
    root: fileURLToPath(new URL('.', import.meta.url)),
    include: ['**/*.browser.ts'],
    testTimeout: 60_000,
    hookTimeout: 180_000,
  },
})
