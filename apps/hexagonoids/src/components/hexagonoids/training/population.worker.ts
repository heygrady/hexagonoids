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
import { watchPopulation } from '../telemetry/watchPopulation'
import { COLONY_IDS, isColony } from '../worlds/colonies'
import { type Hero, tryOut } from './heroes'
import { goalOf, type PopulationId } from './populations'
import {
  loadHeroes,
  loadNewest,
  loadPopulation,
  type Origin,
  RECENT_AVERAGES,
  saveHeroes,
  savePopulation,
} from './savedPopulations'
import type {
  GenerationReport,
  PilotsName,
  PopulationName,
} from './startPopulations'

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

/** How the populations with each goal evolve. */
const METHODS: Record<GoalName, AlgorithmName> = {
  hunter: 'NEAT',
  miner: 'NEAT',
  generalist: 'NEAT',
}

/** Each population learns on its own world, with as much rock as there is. */
const newPopulation = (id: PopulationId, checkpoint?: unknown) => {
  const goal = goalOf(id)
  return createTraining({
    goal,
    world: isColony(id) ? id : undefined,
    method: METHODS[goal],
    seed: rng.derive(id).toSeed(),
    workers,
    checkpoint,
  })
}

/** What is known of the pilots of a population. */
interface Records {
  averages: number[]
  heroes: Hero[]
  origin?: Origin | undefined
}

/**
 * A population with pilots for a game. Each time that it evolves, the champion of its first generation has a trial in the
 * meantime. All trials are on Earth, so that their points mean the same for each of them.
 */
function pilotTraining(
  id: PopulationId,
  records: Records,
  { checkpoint, name = id }: { checkpoint?: unknown; name?: PilotsName } = {}
): EvolutionSession {
  const session = newPopulation(id, checkpoint)
  let trials = 0
  const tryChampion = async (champion: Champion) => {
    const { average, heroes } = await tryOut(champion, records.heroes, () =>
      rng.derive(`${id}:trial:${trials++}`).toSeed()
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
    if (records.origin !== undefined) generation.origin = records.origin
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
async function savedTraining(id: PopulationId): Promise<EvolutionSession> {
  const newest = await loadNewest(id)
  const { origin } = newest ?? {}
  const heroes = await loadHeroes(id)
  const records: Records = { averages: newest?.averages ?? [], heroes, origin }
  const checkpoint = await loadPopulation(id)
  const session = pilotTraining(id, records, { checkpoint })
  const evolve = session.evolve.bind(session)
  session.evolve = async (limits) => {
    const before = session.checkpoint
    const reason = await evolve(limits)
    const { checkpoint } = session
    if (checkpoint !== undefined && checkpoint !== before) {
      const { averages, heroes } = records
      await savePopulation(id, checkpoint, {
        averages,
        ...(origin !== undefined && { origin }),
      })
      await saveHeroes(id, heroes)
    }
    return reason
  }
  return session
}

/** A population for one game. It starts from nothing, and nothing of it is saved. */
const freshTraining = (id: PopulationId) =>
  pilotTraining(id, { averages: [], heroes: [] }, { name: `fresh:${id}` })

/** A population for observe mode. It always starts from nothing. */
const observedTraining = (method: AlgorithmName) => {
  const seed = rng.derive(`observe:${method}`).toSeed()
  return createTraining({ goal: 'miner', alone: true, method, seed, workers })
}

type Served = Pick<EvolutionSession, 'evolve' | 'stop' | 'onGeneration'>

/** A population that is made, or read from the storage, when it evolves for the first time. Most of them never do on a visit. */
function whenNeeded(
  create: () => EvolutionSession | Promise<EvolutionSession>
): Served {
  let made: Promise<EvolutionSession> | undefined
  let isStopped = false

  const make = async () => {
    const session = await create()
    const { onGeneration } = session
    session.onGeneration = async (generation) => {
      await onGeneration?.(generation)
      await served.onGeneration?.(generation)
    }
    return session
  }
  const served: Served = {
    onGeneration: undefined,
    evolve: async (limits) => {
      isStopped = false
      made ??= make()
      const session = await made
      return isStopped ? 'stopped' : session.evolve(limits)
    },
    stop: async () => {
      isStopped = true
      const session = await made
      await session?.stop()
    },
  }
  return served
}

const sessions = new Map<PopulationName, Served>()
for (const id of [...GOAL_NAMES, ...COLONY_IDS]) {
  const add = (
    name: PilotsName,
    create: () => EvolutionSession | Promise<EvolutionSession>
  ) => {
    const watched = async () => {
      const session = await create()
      if (import.meta.env.TELEMETRY) watchPopulation(name, session, WORKERS)
      return session
    }
    sessions.set(name, whenNeeded(watched))
  }
  add(id, () => savedTraining(id))
  add(`fresh:${id}`, () => freshTraining(id))
}
for (const method of SUPPORTED_ALGORITHMS) {
  const create = () => observedTraining(method)
  sessions.set(`observe:${method}`, whenNeeded(create))
}

if (import.meta.env.TELEMETRY) recordToPage()
servePopulations(Object.fromEntries(sessions))
