import { defineConfig } from 'vite-plus'

import { libraryBuild, packTasks } from '../../pack.config.ts'

export default defineConfig({
  pack: libraryBuild(['src/node/serve.ts']),
  run: packTasks('packages/telemetry'),
})
