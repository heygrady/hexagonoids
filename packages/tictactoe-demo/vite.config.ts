import { defineConfig } from 'vite-plus'

import { libraryBuild, packTasks } from '../../pack.config.ts'

export default defineConfig({
  pack: libraryBuild(['src/train.ts']),
  run: packTasks('packages/tictactoe-demo'),
})
