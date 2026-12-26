import {
  createTraining,
  SUPPORTED_ALGORITHMS,
} from '@heygrady/hexagonoids-demo'
import { GOAL_NAMES, type GoalName } from '@heygrady/hexagonoids-environment'
import {
  servePopulations,
  SharedWorkers,
} from '@neat-evolution/evolution-session'
import type { AlgorithmName } from '@neat-evolution/evolution-session/algorithms'
import { createRNG } from '@neat-evolution/utils'

import { loadPopulation, savePopulation } from './savedPopulations'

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

/** How each population of the arena evolves. */
const METHODS: Record<GoalName, AlgorithmName> = {
  hunter: 'NEAT',
  miner: 'NEAT',
  generalist: 'NEAT',
}

/** How often a population is saved, in milliseconds. A player who leaves loses no more than that. */
const SAVE_PERIOD = 5000

/** A population of the arena. It goes on from the last visit, and saves itself. */
async function arenaTraining(goal: GoalName) {
  let savedAt = performance.now()
  const session = createTraining({
    goal,
    method: METHODS[goal],
    seed: rng.derive(goal).toSeed(),
    workers,
    checkpoint: await loadPopulation(goal),
    onGeneration: () => {
      const { checkpoint } = session
      const now = performance.now()
      if (now - savedAt < SAVE_PERIOD || checkpoint === undefined) return
      savedAt = now
      // The training does not wait for it.
      void savePopulation(goal, checkpoint)
    },
  })
  return [goal, session] as const
}

/** A population for observe mode. It always starts from nothing. */
const observedTraining = (method: AlgorithmName) => {
  const name = `observe:${method}`
  const seed = rng.derive(name).toSeed()
  return [
    name,
    createTraining({ goal: 'miner', method, seed, workers }),
  ] as const
}

/** The page sends nothing before the last line. A population costs nothing until the page starts it. */
async function serve() {
  const arena = await Promise.all(GOAL_NAMES.map(arenaTraining))
  const observed = SUPPORTED_ALGORITHMS.map(observedTraining)
  servePopulations(Object.fromEntries([...arena, ...observed]))
}

// Vite makes a worker a plain script, which cannot wait outside of a function.
void serve()
