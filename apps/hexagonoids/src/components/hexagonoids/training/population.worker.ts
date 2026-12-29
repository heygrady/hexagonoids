import { createTraining } from '@heygrady/hexagonoids-demo'
import {
  createWasmRunner,
  GOAL_NAMES,
  type GoalName,
  setAcceleratedRunner,
  setWasmSimulationRuntime,
  WasmGameRuntime,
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
 * A population with pilots for a game. It goes on from the last visit, and is saved each time that it stops to evolve. Each learns on
 * its own world, with as much rock as there is.
 *
 * Populations evolve continuously with speciated CPPN NEAT (`pop=160, speciesTarget=8, dropoffAge=40`) and balanced
 * link/node add-remove mutations so topologies keep innovating without bloating over tens of thousands of generations.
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

  let trial: Promise<void> | undefined
  session.onGeneration = async (generation: GenerationReport) => {
    trial ??= tryChampion(generation.champion)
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
      await savePopulation(id, checkpoint, {
        averages,
        ...(origin !== undefined && { origin }),
      })
    }
    return reason
  }
  return session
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

// Load Rust/WASM before calling servePopulations (which signals handler.ready()); fail loudly on error.
async function start() {
  const wasmResponse = await fetch('/wasm/hexagonoids_wasm.wasm')
  if (!wasmResponse.ok) {
    throw new Error(
      `Failed to load /wasm/hexagonoids_wasm.wasm (${wasmResponse.status} ${wasmResponse.statusText})`
    )
  }
  const wasmBytes = await wasmResponse.arrayBuffer()
  setAcceleratedRunner(await createWasmRunner(wasmBytes))
  setWasmSimulationRuntime(await WasmGameRuntime.create(wasmBytes))
  if (import.meta.env.TELEMETRY) recordToPage()
  servePopulations(Object.fromEntries(sessions))
}

start().catch((error: unknown) => {
  setTimeout(() => {
    throw error
  })
})
