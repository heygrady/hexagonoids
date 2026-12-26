import {
  createTraining,
  SUPPORTED_ALGORITHMS,
} from '@heygrady/hexagonoids-demo'
import { GOAL_NAMES, type GoalName } from '@heygrady/hexagonoids-environment'
import { recordToPage } from '@heygrady/telemetry'
import {
  type Champion,
  type EvolutionSession,
  servePopulations,
  SharedWorkers,
} from '@neat-evolution/evolution-session'
import type { AlgorithmName } from '@neat-evolution/evolution-session/algorithms'
import { createRNG } from '@neat-evolution/utils'

import { recordTrial } from '../telemetry/recordLesson'
import { watchPopulations } from '../telemetry/watchPopulations'
import { type Hero, tryOut } from './heroes'
import {
  loadHeroes,
  loadNewest,
  loadPopulation,
  RECENT_AVERAGES,
  saveHeroes,
  savePopulation,
} from './savedPopulations'
import type { GenerationReport } from './startPopulations'

/**
 * Half of the cores, and at most six. The pilots of more workers are no harder to beat, and every worker takes about
 * 150 MB of memory while it trains.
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

/** What is known of the pilots of a population of the arena. */
interface Records {
  averages: number[]
  heroes: Hero[]
}

/** A population of the arena. Each time that it evolves, the champion of its first generation has a trial in the meantime. */
function arenaTraining(
  goal: GoalName,
  records: Records,
  { checkpoint, name = goal }: { checkpoint?: unknown; name?: string } = {}
): EvolutionSession {
  const session = newPopulation(goal, checkpoint)
  let trials = 0
  const tryChampion = async (champion: Champion) => {
    const { average, heroes } = await tryOut(champion, records.heroes, () =>
      rng.derive(`${goal}:trial:${trials++}`).toSeed()
    )
    records.heroes = heroes
    records.averages = [average, ...records.averages].slice(0, RECENT_AVERAGES)
    if (import.meta.env.TELEMETRY) {
      recordTrial(name, champion.generation, average)
    }
  }

  let trial: Promise<void> | undefined
  session.onGeneration = (generation: GenerationReport) => {
    trial ??= tryChampion(generation.champion)
    generation.averages = records.averages
  }
  const evolve = session.evolve.bind(session)
  session.evolve = async (limits) => {
    trial = undefined
    const reason = await evolve(limits)
    await trial
    return reason
  }
  return session
}

/** A population that goes on from the last visit. It is saved each time that it stops to evolve. */
async function savedTraining(goal: GoalName) {
  const records: Records = {
    averages: (await loadNewest(goal))?.averages ?? [],
    heroes: await loadHeroes(goal),
  }
  const checkpoint = await loadPopulation(goal)
  const session = arenaTraining(goal, records, { checkpoint })
  const evolve = session.evolve.bind(session)
  session.evolve = async (limits) => {
    const before = session.checkpoint
    const reason = await evolve(limits)
    const { checkpoint } = session
    if (checkpoint !== undefined && checkpoint !== before) {
      await savePopulation(goal, checkpoint, records.averages)
      await saveHeroes(goal, records.heroes)
    }
    return reason
  }
  return [goal, session] as const
}

/** A population for one game. It starts from nothing, and nothing of it is saved. */
const freshTraining = (goal: GoalName) => {
  const name = `fresh:${goal}`
  const records: Records = { averages: [], heroes: [] }
  return [name, arenaTraining(goal, records, { name })] as const
}

/** A population for observe mode. It always starts from nothing. */
const observedTraining = (method: AlgorithmName) => {
  const name = `observe:${method}`
  const seed = rng.derive(name).toSeed()
  return [
    name,
    createTraining({ goal: 'miner', alone: true, method, seed, workers }),
  ] as const
}

/** The page sends nothing before the last line. A population costs nothing until the page starts it. */
async function serve() {
  const arena = await Promise.all(GOAL_NAMES.map(savedTraining))
  const observed = SUPPORTED_ALGORITHMS.map(observedTraining)
  const fresh = GOAL_NAMES.map(freshTraining)
  if (import.meta.env.TELEMETRY) {
    recordToPage()
    watchPopulations([...arena, ...fresh], WORKERS)
  }
  servePopulations(Object.fromEntries([...arena, ...fresh, ...observed]))
}

// Vite makes a worker a plain script, which cannot wait outside of a function.
void serve()
