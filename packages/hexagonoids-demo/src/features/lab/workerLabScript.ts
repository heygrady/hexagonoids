import { Handler } from '@neat-evolution/worker-runtime'

import { analyzeGenome } from './analyzeGenome.js'
import { analyze } from './workerLabActions.js'

const handler = new Handler()
handler.register(analyze, ({ pathname, index, options }) =>
  analyzeGenome(pathname, index, options)
)
handler.ready()
