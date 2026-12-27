import {
  createTraining,
  extractLinkWeights,
  type OptimizerState,
  polishChampionAsync,
  SUPPORTED_ALGORITHMS,
} from '@heygrady/hexagonoids-demo'
import {
  createWasmRunner,
  GOAL_NAMES,
  type GoalName,
  setAcceleratedRunner,
} from '@heygrady/hexagonoids-environment'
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
import { goalOf, type PopulationId } from './populations'
import {
  loadNewest,
  loadPopulation,
  RECENT_AVERAGES,
  savePopulation,
} from './savedPopulations'
import type { GenerationReport, PopulationName } from './startPopulations'
import { tryOut } from './trial'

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
  hunter: 'CPPN',
  miner: 'CPPN',
  generalist: 'CPPN',
}

/** Hybrid CPPN → SNES starts once a population has matured past this generation. */
const HYBRID_START_GENERATION = 60
/** Run a short SNES polish burst every N generations once hybrid mode is active. */
const SNES_CADENCE = 5
const SNES_BURST_STEPS = 2
const SNES_POPULATION_SIZE = 20
const SNES_WORLD_SIZE = 20
const SNES_GAMES = 20
const SNES_ROUNDS = 2

/** Keep existing SNES state only when it still matches the champion's link count. */
function compatibleOptimizerState(
  state: OptimizerState | undefined,
  champion: Champion
): OptimizerState | undefined {
  if (state === undefined) return undefined
  try {
    return extractLinkWeights(champion).length === state.dim ? state : undefined
  } catch {
    return undefined
  }
}

/**
 * A population with pilots for a game. It goes on from the last visit, and is saved each time that it stops to evolve. Each learns on
 * its own world, with as much rock as there is.
 *
 * Each time that it evolves, the champion of its first generation has a trial in the meantime. All trials are on Home, so that their
 * points mean the same for each population.
 */
async function pilotTraining(id: PopulationId): Promise<EvolutionSession> {
  const goal = goalOf(id)
  const world = isColony(id) ? id : undefined
  const saved = await loadNewest(id)
  let averages = saved?.averages ?? []
  const origin = saved?.origin
  let optimizerState = saved?.optimizerState
  let bestPolished: Champion | undefined =
    saved?.champion !== undefined && optimizerState !== undefined
      ? saved.champion
      : undefined
  const session = createTraining({
    goal,
    world,
    method: METHODS[goal],
    seed: rng.derive(id).toSeed(),
    workers,
    checkpoint: await loadPopulation(id),
  })

  let trials = 0
  const tryChampion = async (champion: Champion) => {
    const average = await tryOut(champion, () =>
      rng.derive(`${id}:trial:${trials++}`).toSeed()
    )
    averages = [average, ...averages].slice(0, RECENT_AVERAGES)
    if (import.meta.env.TELEMETRY) {
      recordTrial(id, champion.generation, average)
    }
  }

  let polishRuns = 0
  const polishIfReady = async (champion: Champion): Promise<Champion> => {
    if (champion.generation < HYBRID_START_GENERATION) return champion
    if (champion.generation % SNES_CADENCE !== 0) {
      return bestPolished !== undefined &&
        bestPolished.fitness >= champion.fitness
        ? { ...bestPolished, generation: champion.generation }
        : champion
    }
    const baseState = compatibleOptimizerState(optimizerState, champion)
    try {
      const result = await polishChampionAsync(champion, {
        optimizer: 'SNES',
        state: baseState,
        goal,
        world,
        populationSize: SNES_POPULATION_SIZE,
        worldSize: SNES_WORLD_SIZE,
        games: SNES_GAMES,
        rounds: SNES_ROUNDS,
        steps: SNES_BURST_STEPS,
        preserveGeneration: true,
        seed: rng.derive(`${id}:snes:${polishRuns++}`).toSeed(),
      })
      optimizerState = result.state
      if (
        bestPolished === undefined ||
        result.champion.fitness >= bestPolished.fitness
      ) {
        bestPolished = result.champion
      }
      return bestPolished.fitness >= champion.fitness
        ? { ...bestPolished, generation: champion.generation }
        : champion
    } catch {
      return champion
    }
  }

  let trial: Promise<void> | undefined
  session.onGeneration = async (generation: GenerationReport) => {
    const champion = await polishIfReady(generation.champion)
    generation.champion = champion
    trial ??= tryChampion(champion)
    generation.averages = averages
    if (origin !== undefined) generation.origin = origin
  }
  const evolve = session.evolve.bind(session)
  session.evolve = async (limits) => {
    trial = undefined
    const { checkpoint: old } = session
    const reason = await evolve(limits)
    await trial
    const { checkpoint } = session
    if (checkpoint !== undefined && checkpoint !== old) {
      const savedCheckpoint =
        bestPolished !== undefined &&
        bestPolished.fitness >= checkpoint.champion.fitness
          ? {
              ...checkpoint,
              champion: {
                ...bestPolished,
                generation: checkpoint.generation,
              },
            }
          : checkpoint
      await savePopulation(id, savedCheckpoint, {
        averages,
        ...(origin !== undefined && { origin }),
        ...(optimizerState !== undefined && { optimizerState }),
      })
    }
    return reason
  }
  return session
}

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
  const create = async () => {
    const session = await pilotTraining(id)
    if (import.meta.env.TELEMETRY) watchPopulation(id, session, WORKERS)
    return session
  }
  sessions.set(id, whenNeeded(create))
}
for (const method of SUPPORTED_ALGORITHMS) {
  const create = () => observedTraining(method)
  sessions.set(`observe:${method}`, whenNeeded(create))
}

// Load Rust/WASM before calling servePopulations (which signals handler.ready()); fail loudly on error.
async function start() {
  const wasmResponse = await fetch('/wasm/hexagonoids_wasm.wasm')
  if (!wasmResponse.ok) {
    throw new Error(
      `Failed to load /wasm/hexagonoids_wasm.wasm (${wasmResponse.status} ${wasmResponse.statusText})`
    )
  }
  setAcceleratedRunner(await createWasmRunner(await wasmResponse.arrayBuffer()))
  if (import.meta.env.TELEMETRY) recordToPage()
  servePopulations(Object.fromEntries(sessions))
}

start().catch((error: unknown) => {
  setTimeout(() => {
    throw error
  })
})
