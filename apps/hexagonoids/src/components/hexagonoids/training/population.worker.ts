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

import { tryOut } from './heroes'
import {
  loadHeroes,
  loadNewest,
  loadPopulation,
  RECENT_SCORES,
  saveHeroes,
  savePopulation,
} from './savedPopulations'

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

const newPopulation = (goal: GoalName, checkpoint?: unknown) =>
  createTraining({
    goal,
    method: METHODS[goal],
    seed: rng.derive(goal).toSeed(),
    workers,
    checkpoint,
  })

/**
 * A population of the arena. It goes on from the last visit, and is saved each time that it stops to evolve. While it
 * evolves, its newest pilot from before that tries to become a hero. That is about a twentieth of the work of a generation.
 */
async function arenaTraining(goal: GoalName) {
  const session = newPopulation(goal, await loadPopulation(goal))
  let scores = (await loadNewest(goal))?.scores ?? []
  let heroes = await loadHeroes(goal)
  let trials = 0
  let trying = false

  const tryNewest = async () => {
    const newest = session.checkpoint?.champion
    if (newest === undefined || trying) return
    trying = true
    try {
      heroes = await tryOut(goal, newest, heroes, () =>
        rng.derive(`${goal}:trial:${trials++}`).toSeed()
      )
      await saveHeroes(goal, heroes)
    } finally {
      trying = false
    }
  }

  session.onGeneration = ({ champion }) => {
    scores = [champion.fitness, ...scores].slice(0, RECENT_SCORES)
  }
  const evolve = session.evolve.bind(session)
  session.evolve = async (limits) => {
    const before = session.checkpoint
    void tryNewest()
    const reason = await evolve(limits)
    const { checkpoint } = session
    if (checkpoint !== undefined && checkpoint !== before) {
      await savePopulation(goal, checkpoint, scores)
    }
    return reason
  }
  return [goal, session] as const
}

/** A population for one game. It starts from nothing, and nothing of it is saved. */
const freshTraining = (goal: GoalName) =>
  [`fresh:${goal}`, newPopulation(goal)] as const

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
  const fresh = GOAL_NAMES.map(freshTraining)
  servePopulations(Object.fromEntries([...arena, ...fresh, ...observed]))
}

// Vite makes a worker a plain script, which cannot wait outside of a function.
void serve()
