import type { WorldId } from '@heygrady/hexagonoids-engine'
import {
  createEnvironment,
  type GoalName,
} from '@heygrady/hexagonoids-environment'
import {
  AntitheticES,
  CMAES,
  type ContinuousOptimizer,
  fromState,
  type OptimizerState,
  PGPE,
  SNES,
} from '@neat-evolution/evolution-optimizer'
import {
  type Champion,
  championExecutor,
} from '@neat-evolution/evolution-session'
import {
  type AlgorithmName,
  algorithms,
} from '@neat-evolution/evolution-session/algorithms'
import { createRNG } from '@neat-evolution/utils'

export type OptimizerName = 'SNES' | 'AntitheticES' | 'PGPE' | 'CMAES'

export interface PolishStepReport {
  step: number
  meanFitness: number
  bestFitness: number
  champion: Champion
  elapsedMs: number
}

export interface PolishOptions {
  /** Which continuous weight optimizer to run. Defaults to `'SNES'`. */
  optimizer?: OptimizerName | undefined
  /** Resume from a serialized optimizer state. */
  state?: OptimizerState | undefined
  /** What the pilot is scored for. Defaults to `'hunter'`. */
  goal?: GoalName | undefined
  /** Which world to fly on. Defaults to Home. */
  world?: WorldId | undefined
  /** Candidates per step (must be even for antithetic mirror pairs). Defaults to 100. */
  populationSize?: number | undefined
  /** Flights per candidate per step, split across `rounds` worlds. Defaults to 40. */
  games?: number | undefined
  /** Independent worlds per candidate per step. Defaults to 4. */
  rounds?: number | undefined
  /** Pilots per world (must be even so mirror pairs share the same world). Defaults to 20. */
  worldSize?: number | undefined
  /** Flight tick cap. Defaults to 1200 for miner, 3600 otherwise. */
  maxTicks?: number | undefined
  /** Initial perturbation scale. Defaults to 0.15. */
  sigma?: number | undefined
  /** Maximum optimizer steps. Defaults to 20. */
  steps?: number | undefined
  /** Optional wall-clock limit in seconds. */
  secondsLimit?: number | undefined
  /** Deterministic seed. Defaults to `'snes-polish'`. */
  seed?: string | undefined
  /** Optional progress callback invoked after each optimizer step. */
  onStep?: ((report: PolishStepReport) => void) | undefined
}

export interface PolishResult {
  champion: Champion
  steps: number
  elapsedMs: number
  state: OptimizerState
}

interface LinkFactoryShape {
  links?: unknown[]
}

function algorithmById(id: string) {
  for (const name of Object.keys(algorithms) as AlgorithmName[]) {
    if (algorithms[name].id === id) return algorithms[name]
  }
  throw new Error(`Unknown champion algorithm "${id}"`)
}

function isLinkTuple(entry: unknown): entry is [number, number, number] {
  return (
    Array.isArray(entry) && entry.length >= 3 && typeof entry[2] === 'number'
  )
}

function isLinkObject(entry: unknown): entry is { weight: number } {
  return (
    typeof entry === 'object' &&
    entry !== null &&
    'weight' in entry &&
    typeof (entry as { weight: unknown }).weight === 'number'
  )
}

/** Extracts the mutable link weight vector from a saved champion genome. */
export function extractLinkWeights(champion: Champion): Float64Array {
  const factoryOptions = champion.genome.factoryOptions as
    | LinkFactoryShape
    | undefined
  const links = factoryOptions?.links
  if (!Array.isArray(links) || links.length === 0) {
    throw new Error('Champion genome has no links to optimize')
  }
  const weights = new Float64Array(links.length)
  for (let i = 0; i < links.length; i++) {
    const entry = links[i]
    if (isLinkTuple(entry)) {
      weights[i] = entry[2]
    } else if (isLinkObject(entry)) {
      weights[i] = entry.weight
    } else {
      throw new Error(`Unsupported link entry at index ${i}`)
    }
  }
  return weights
}

/** Returns a cloned Champion with its link weights replaced by `weights`. */
export function withLinkWeights(
  champion: Champion,
  weights: Float64Array,
  fitness = champion.fitness,
  generation = champion.generation
): Champion {
  const cloned = structuredClone(champion)
  cloned.fitness = fitness
  cloned.generation = generation
  const factoryOptions = cloned.genome.factoryOptions as LinkFactoryShape
  const links = factoryOptions.links
  if (!Array.isArray(links) || links.length !== weights.length) {
    throw new Error(
      `Weight vector length (${weights.length}) does not match genome link count (${Array.isArray(links) ? links.length : 0})`
    )
  }
  for (let i = 0; i < links.length; i++) {
    const entry = links[i]
    const w = weights[i] ?? 0
    if (isLinkTuple(entry)) {
      entry[2] = w
    } else if (isLinkObject(entry)) {
      entry.weight = w
    }
  }
  return cloned
}

function createOptimizer(
  name: OptimizerName,
  initialMean: Float64Array,
  sigma: number,
  state?: OptimizerState
): ContinuousOptimizer {
  if (state !== undefined) return fromState(state)
  const dim = initialMean.length
  switch (name) {
    case 'SNES':
      return new SNES({ dim, initialMean, initialSigma: sigma })
    case 'AntitheticES':
      return new AntitheticES({ dim, initialMean, sigma })
    case 'PGPE':
      return new PGPE({ dim, initialMean, initialSigma: sigma })
    case 'CMAES':
      return new CMAES({ dim, initialMean, initialSigma: sigma })
  }
}

/**
 * Polishes a trained champion's link weights using a continuous black-box optimizer
 * (default: `SNES`) from `@neat-evolution/evolution-optimizer`.
 *
 * Mirror pairs `(2i, 2i + 1)` are always placed in the same `scoreTogether` world so
 * Common Random Numbers cancel flight luck.
 */
export function polishChampion(
  champion: Champion,
  {
    optimizer: optimizerName = 'SNES',
    state,
    goal: goalName = 'hunter',
    world: worldId,
    populationSize = 100,
    games = 40,
    rounds = 4,
    worldSize = 20,
    maxTicks = goalName === 'miner' ? 1_200 : undefined,
    sigma = 0.15,
    steps = 20,
    secondsLimit,
    seed = 'snes-polish',
    onStep,
  }: PolishOptions = {}
): PolishResult {
  const evenPop = Math.max(2, populationSize - (populationSize % 2))
  const evenWorld = Math.max(2, worldSize - (worldSize % 2))
  const flightsPerWorld = Math.max(1, Math.round(games / rounds))
  const algorithm = algorithmById(champion.algorithm)
  const environment = createEnvironment({
    goal: goalName,
    games: flightsPerWorld,
    ...(maxTicks !== undefined && { maxTicks }),
    ...(worldId !== undefined && { world: worldId }),
  })
  const evaluateGroup = environment.evaluateGroup?.bind(environment)
  if (evaluateGroup === undefined) {
    throw new Error('Hexagonoids environment does not support evaluateGroup')
  }
  const initialWeights = extractLinkWeights(champion)
  const opt = createOptimizer(optimizerName, initialWeights, sigma, state)
  const rng = createRNG(seed)

  const startedAt = performance.now()
  let completedSteps = 0
  let latestChampion = champion

  for (let step = 0; step < steps; step++) {
    if (
      secondsLimit !== undefined &&
      step > 0 &&
      (performance.now() - startedAt) / 1000 >= secondsLimit
    ) {
      break
    }

    const stepRng = rng.derive(`step:${opt.step}`)
    const candidates = opt.ask(evenPop, stepRng)
    const executors = candidates.map((weights) =>
      championExecutor(algorithm, withLinkWeights(champion, weights))
    )

    // Keep mirror pairs (2i, 2i+1) together in the same world for Common Random Numbers.
    const pairCount = evenPop / 2
    const pairsPerWorld = Math.max(1, Math.floor(evenWorld / 2))
    const fitnesses = new Float64Array(evenPop)

    for (let round = 0; round < rounds; round++) {
      const deal = stepRng.derive(`deal:${round}`)
      const pairOrder = Array.from({ length: pairCount }, (_, p) => ({
        p,
        key: deal.gen(),
      }))
        .sort((a, b) => a.key - b.key)
        .map(({ p }) => p)

      let worldIndex = 0
      for (let i = 0; i < pairOrder.length; i += pairsPerWorld) {
        const groupPairs = pairOrder.slice(i, i + pairsPerWorld)
        const indices: number[] = []
        const groupExecutors = []
        for (const p of groupPairs) {
          indices.push(2 * p, 2 * p + 1)
          const pos = executors[2 * p]
          const neg = executors[2 * p + 1]
          if (pos !== undefined && neg !== undefined) {
            groupExecutors.push(pos, neg)
          }
        }
        const worldRng = stepRng.derive(`r:${round}:w:${worldIndex++}`)
        const scores = evaluateGroup(groupExecutors, {
          rng: worldRng,
        })
        for (let j = 0; j < indices.length; j++) {
          const idx = indices[j]
          if (idx !== undefined) {
            fitnesses[idx] = (fitnesses[idx] ?? 0) + (scores[j] ?? 0) / rounds
          }
        }
      }
    }

    opt.tell(fitnesses)
    completedSteps++

    let sum = 0
    for (let i = 0; i < fitnesses.length; i++) sum += fitnesses[i] ?? 0
    const meanFitness = sum / fitnesses.length
    latestChampion = withLinkWeights(
      champion,
      opt.mean,
      opt.bestFitness,
      champion.generation + completedSteps
    )

    onStep?.({
      step: opt.step,
      meanFitness,
      bestFitness: opt.bestFitness,
      champion: latestChampion,
      elapsedMs: performance.now() - startedAt,
    })
  }

  return {
    champion: latestChampion,
    steps: completedSteps,
    elapsedMs: performance.now() - startedAt,
    state: opt.toState(),
  }
}
