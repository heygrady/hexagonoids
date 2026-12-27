import { join } from 'node:path'
import { Worker } from 'node:worker_threads'

import type { Champion } from '@neat-evolution/evolution-session'

import { DEFAULT_TRAINING_METHOD } from './algorithmSettings.js'
import { createTraining, type TrainingOptions } from './createTraining.js'
import { mean } from './evaluation/metrics.js'
import { packageRoot } from './packageRoot.js'
import {
  appendGenerationLog,
  resolveGenerationsLogPath,
} from './persistence/appendGenerationLog.js'
import { generationGenomePath, saveGenome } from './persistence/saveGenome.js'

export interface TrainOptions extends Pick<
  TrainingOptions,
  | 'alone'
  | 'games'
  | 'goal'
  | 'maxTicks'
  | 'method'
  | 'populationSize'
  | 'seed'
  | 'threads'
> {
  /** How many generations to train. */
  generations?: number | undefined
  /** Stops after this time, if it is not done before. */
  seconds?: number | undefined
  /** Where the files go. */
  outputDir?: string | undefined
  /** Reports each generation whose number can be divided by this. */
  logInterval?: number | undefined
  /** Where each worker writes a CPU profile. Without it they write none. */
  cpuProfileDir?: string | undefined
}

export interface TrainResult {
  best: Champion
  bestFilePath: string
  generationsLogPath: string
  genomesDir: string
}

/** Trains in Node, with a worker for each core but one, and saves what comes out. */
export async function train({
  generations = 200,
  seconds = 900,
  outputDir = packageRoot,
  logInterval = 10,
  cpuProfileDir,
  seed = 'hexagonoids',
  ...options
}: TrainOptions = {}): Promise<TrainResult> {
  const { method = DEFAULT_TRAINING_METHOD } = options
  // Node writes the profiles itself, when each worker ends.
  const execArgv =
    cpuProfileDir == null
      ? []
      : ['--cpu-prof', `--cpu-prof-dir=${cpuProfileDir}`]

  const session = createTraining({
    ...options,
    seed,
    createWorker: () =>
      new Worker(new URL('./train.worker.js', import.meta.url), {
        execArgv,
        // A few MB are enough for new objects. Without a limit, V8 takes 128 MB in each worker.
        resourceLimits: { maxYoungGenerationSizeMb: 12 },
      }),
    onGeneration: async ({ number, champion, species, elapsedMs }) => {
      const points = Array.from(
        session.population?.organismValues() ?? [],
        ({ fitness }) => fitness ?? 0
      )
      const meanFitness = mean(points)
      if (number % logInterval === 0) {
        console.log(
          `Generation ${number}: best ${champion.fitness.toFixed(0)} for its goal, average ${meanFitness.toFixed(0)}, ${species} species, ${(elapsedMs / 1000).toFixed(1)} s`
        )
      }
      await appendGenerationLog(
        {
          generation: number,
          method,
          bestFitness: champion.fitness,
          meanFitness,
          seed,
          elapsedMs,
          timestamp: new Date().toISOString(),
        },
        outputDir
      )
      await saveGenome(generationGenomePath(outputDir, number), champion)
    },
  })

  await session.evolve({ generations, secondsLimit: seconds })
  const best = session.checkpoint?.champion
  if (best == null) throw new Error('No generation finished')
  const bestFilePath = join(outputDir, `best-${method}.json`)
  await saveGenome(bestFilePath, best)

  return {
    best,
    bestFilePath,
    generationsLogPath: resolveGenerationsLogPath(outputDir),
    genomesDir: join(outputDir, 'genomes'),
  }
}
