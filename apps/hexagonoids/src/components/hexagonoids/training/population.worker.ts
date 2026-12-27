import {
  createTraining,
  extractLinkWeights,
  type OptimizerState,
  polishChampionAsync,
  pruneChampionLinks,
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

/**
 * Pure CPPN (with Hall-of-Fame opponents) runs until this generation.
 * Once reached, weak links are pruned once and training transitions cleanly to
 * long, uninterrupted SNES polishing with persisted adapted `sigma`.
 */
const SNES_START_GENERATION = 60
const SNES_POPULATION_SIZE = 20
const SNES_WORLD_SIZE = 20
const SNES_GAMES = 20
const SNES_ROUNDS = 2
const SNES_PRUNE_MIN_WEIGHT = 0.05
const SNES_PRUNE_MIN_LINKS = 40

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

  let snesStopped = false
  let polishRuns = 0

  /**
   * Runs uninterrupted SNES polishing from `baseChampion`, preserving adapted per-weight
   * `sigma` in `optimizerState` across lessons and advancing `generation` monotonically.
   */
  const evolveWithSnes = async (
    baseChampion: Champion,
    limits: Parameters<EvolutionSession['evolve']>[0]
  ): Promise<'finished' | 'patience' | 'time' | 'stopped'> => {
    snesStopped = false
    const compatible = compatibleOptimizerState(optimizerState, baseChampion)
    // One-shot dead-link trim when first entering SNES (or when resuming without compatible state).
    const activeChampion =
      compatible !== undefined
        ? baseChampion
        : pruneChampionLinks(baseChampion, {
            minWeight: SNES_PRUNE_MIN_WEIGHT,
            minLinks: SNES_PRUNE_MIN_LINKS,
          })
    let state = compatible
    let latestChampion = activeChampion
    let bestFitness = activeChampion.fitness
    let bestGeneration = activeChampion.generation
    const maxGenerations = limits?.generations ?? Number.POSITIVE_INFINITY
    const secondsLimit = limits?.secondsLimit ?? Number.POSITIVE_INFINITY
    const patience = limits?.patience ?? Number.POSITIVE_INFINITY
    const startedAt = performance.now()
    let reason: 'finished' | 'patience' | 'time' | 'stopped' = 'finished'

    trial = undefined
    for (let step = 0; step < maxGenerations; step++) {
      if (snesStopped) {
        reason = 'stopped'
        break
      }
      const result = await polishChampionAsync(latestChampion, {
        optimizer: 'SNES',
        state,
        goal,
        world,
        populationSize: SNES_POPULATION_SIZE,
        worldSize: SNES_WORLD_SIZE,
        games: SNES_GAMES,
        rounds: SNES_ROUNDS,
        steps: 1,
        seed: rng.derive(`${id}:snes:${polishRuns++}`).toSeed(),
      })
      state = result.state
      optimizerState = result.state
      latestChampion = result.champion
      bestPolished = result.champion
      if (latestChampion.fitness > bestFitness) {
        bestFitness = latestChampion.fitness
        bestGeneration = latestChampion.generation
      }
      const report: GenerationReport = {
        number: latestChampion.generation,
        champion: latestChampion,
        best: latestChampion,
        species: 1,
        elapsedMs: performance.now() - startedAt,
        averages,
        ...(origin !== undefined && { origin }),
      }
      trial ??= tryChampion(latestChampion)
      await session.onGeneration?.(report)
      if (snesStopped) {
        reason = 'stopped'
        break
      }
      if (latestChampion.generation - bestGeneration >= patience) {
        reason = 'patience'
        break
      }
      if ((performance.now() - startedAt) / 1000 >= secondsLimit) {
        reason = 'time'
        break
      }
    }

    await trial
    const baseCheckpoint = session.checkpoint ?? latestSavedCheckpoint
    if (baseCheckpoint !== undefined) {
      await savePopulation(
        id,
        {
          ...baseCheckpoint,
          generation: latestChampion.generation,
          champion: latestChampion,
        },
        {
          averages,
          ...(origin !== undefined && { origin }),
          ...(optimizerState !== undefined && { optimizerState }),
        }
      )
    }
    return reason
  }

  let latestSavedCheckpoint = session.checkpoint

  let trial: Promise<void> | undefined
  session.onGeneration = async (generation: GenerationReport) => {
    trial ??= tryChampion(generation.champion)
    generation.averages = averages
    if (origin !== undefined) generation.origin = origin
  }
  const stop = session.stop.bind(session)
  session.stop = async () => {
    snesStopped = true
    await stop()
  }
  const evolve = session.evolve.bind(session)
  session.evolve = async (limits) => {
    const startChampion = bestPolished ?? latestSavedCheckpoint?.champion
    if (
      startChampion !== undefined &&
      startChampion.generation >= SNES_START_GENERATION
    ) {
      return evolveWithSnes(startChampion, limits)
    }

    trial = undefined
    const { checkpoint: old } = session
    const reason = await evolve(limits)
    await trial
    const { checkpoint } = session
    if (checkpoint !== undefined && checkpoint !== old) {
      latestSavedCheckpoint = checkpoint
      await savePopulation(id, checkpoint, {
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
