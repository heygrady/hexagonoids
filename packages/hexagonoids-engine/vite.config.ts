import { defineConfig } from 'vite-plus'

import { libraryBuild, packTasks } from '../../pack.config.ts'

export default defineConfig({
  pack: libraryBuild(),
  run: packTasks('packages/hexagonoids-engine'),
  // Solid's server build has no reactivity, and Node picks it by default. The development build
  // reports mistakes.
  resolve: { conditions: ['browser', 'solid', 'development'] },
  ssr: { resolve: { conditions: ['browser', 'solid', 'development'] } },
  test: { setupFiles: ['./test/helpers/noDiagnostics.ts'] },
})
