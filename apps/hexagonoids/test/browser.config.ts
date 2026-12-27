import { fileURLToPath } from 'node:url'

import { defineConfig } from 'vite-plus'

// The tests that need a browser. They are not part of `yarn test`: run `yarn test:browser`.
export default defineConfig({
  test: {
    // Their games are no play sessions.
    env: { LOCAL_TELEMETRY: '0' },
    root: fileURLToPath(new URL('.', import.meta.url)),
    include: ['**/*.browser.ts'],
    // Each file draws without a graphics card, which keeps the whole processor busy.
    fileParallelism: false,
    // GitHub's machines have few processors and no graphics card. Things take several times as long there.
    testTimeout: 240_000,
    expect: { poll: { timeout: 60_000 } },
    hookTimeout: 180_000,
  },
})
