import {
  createTraining,
  SUPPORTED_ALGORITHMS,
} from '@heygrady/hexagonoids-demo'
import { GOAL_NAMES } from '@heygrady/hexagonoids-environment'
import {
  servePopulations,
  SharedWorkers,
} from '@neat-evolution/evolution-session'
import { createRNG } from '@neat-evolution/utils'

/**
 * Half of the cores, and at most six. The pilots of more workers are no harder to beat, and every worker takes about
 * 150 MB of memory.
 */
const WORKERS = Math.min(
  6,
  Math.max(1, Math.floor(navigator.hardwareConcurrency / 2))
)

// This worker holds the populations. The workers that it starts score and breed the networks, for all of them.
const workers = new SharedWorkers({
  threads: WORKERS,
  createWorker: () =>
    new Worker(new URL('./train.worker.ts', import.meta.url), {
      type: 'module',
    }),
})

/** Another one on each visit. */
const rng = createRNG()

// One for each goal and method. A population costs nothing until the page starts it.
const populations = GOAL_NAMES.flatMap((goal) =>
  SUPPORTED_ALGORITHMS.map((method) => {
    const name = `${goal}:${method}`
    const seed = rng.derive(name).toSeed()
    return [name, createTraining({ goal, method, seed, workers })] as const
  })
)

servePopulations(Object.fromEntries(populations))
