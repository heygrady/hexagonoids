import { defineConfig } from 'vite-plus'

import { libraryBuild, packTasks } from '../../pack.config.ts'

export default defineConfig({
  pack: libraryBuild(),
  run: packTasks('packages/hexagonoids-engine'),
  // Solid's server build has no reactivity, and Node picks it by default.
  resolve: { conditions: ['browser', 'solid'] },
  ssr: { resolve: { conditions: ['browser', 'solid'] } },
})
