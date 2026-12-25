import { Worker } from 'node:worker_threads'

import {
  Dispatcher,
  hardwareConcurrency,
  WorkerPool,
} from '@neat-evolution/worker-runtime'

import { applyScoringMethods } from './analyzeGenome.js'
import type { AnalyzeGenomesOptions } from './analyzeGenomes.js'
import type { GenomeBehavior } from './types.js'
import { analyze } from './workerLabActions.js'

/** Analyzes saved genomes in workers. The result has the order of the paths. */
export async function analyzeGenomesInWorkers({
  genomePaths,
  scoringMethods,
  onProgress,
  threadCount = Math.max(1, hardwareConcurrency - 2),
  ...options
}: AnalyzeGenomesOptions & {
  threadCount?: number | undefined
}): Promise<GenomeBehavior[]> {
  const pool = new WorkerPool({
    createWorker: () =>
      new Worker(new URL('./workerLabScript.js', import.meta.url)),
    threadCount: Math.min(threadCount, genomePaths.length),
  })
  const dispatcher = new Dispatcher(pool)
  let completed = 0
  try {
    return await Promise.all(
      genomePaths.map(async (pathname, index) => {
        const analysis = await dispatcher.call(
          analyze({ pathname, index, options })
        )
        completed += 1
        onProgress?.(completed, genomePaths.length)
        return applyScoringMethods(analysis, scoringMethods)
      })
    )
  } finally {
    await dispatcher.terminate()
  }
}
