import { worldOf, type WorldId } from '@heygrady/hexagonoids-engine'
import {
  createEnvironment,
  getAcceleratedRunner,
  type GoalName,
  GOALS,
  scoreTogetherBatch,
} from '@heygrady/hexagonoids-environment'
import { nodeKeyToType, NodeType, toNodeKey } from '@neat-evolution/core'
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

export type { OptimizerState }

export interface PolishStepReport {
  step: number
  meanFitness: number
  bestFitness: number
  champion: Champion
  elapsedMs: number
}

/** One world evaluation task containing antithetic mirror pairs `(2i, 2i + 1)`. */
export interface WorldEvaluationTask {
  round: number
  worldIndex: number
  /** Candidate indices into the optimizer's `ask()` array, in mirror-pair order. */
  indices: number[]
  /** Candidate weight vectors aligned with `indices`. */
  weights: Float64Array[]
  /** Deterministic seed for this world. */
  seed: string
}

/** Evaluates a single world task and returns scores aligned with `task.indices`. */
export type EvaluateWorldFn = (
  task: WorldEvaluationTask
) => number[] | Promise<number[]>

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
  /** Flight tick cap. Defaults to 3600. */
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

export interface PolishAsyncOptions extends PolishOptions {
  /**
   * Optional custom world evaluator (for example, fanning worlds out across `SharedWorkers`).
   * When omitted, creates the local environment and evaluates worlds with `Promise.all`.
   */
  evaluateWorld?: EvaluateWorldFn | undefined
  /**
   * Optional override for the returned champion's `generation` field.
   * Defaults to `champion.generation + completedSteps`.
   */
  preserveGeneration?: boolean | undefined
}

export interface PolishStepOptions {
  /** Candidates per step (must be even for antithetic mirror pairs). Defaults to 100. */
  populationSize?: number | undefined
  /** Independent worlds per candidate per step. Defaults to 4. */
  rounds?: number | undefined
  /** Pilots per world (must be even so mirror pairs share the same world). Defaults to 20. */
  worldSize?: number | undefined
  /** Preserve `champion.generation` instead of incrementing it. */
  preserveGeneration?: boolean | undefined
  /** Start timestamp for `elapsedMs`. Defaults to `performance.now()`. */
  startedAt?: number | undefined
}

export interface PolishResult {
  champion: Champion
  steps: number
  elapsedMs: number
  state: OptimizerState
}

interface LinkFactoryShape {
  links?: unknown[]
  hiddenNodes?: unknown[]
}

export interface PruneLinksOptions {
  /** Links with `|weight| < minWeight` are eligible for pruning. Defaults to `0.05`. */
  minWeight?: number | undefined
  /** Keep at least this many strongest links. Defaults to `40`. */
  minLinks?: number | undefined
}

/**
 * Drops weak links (`|weight| < minWeight`) from a champion genome while preserving output
 * connectivity, keeping at least `minLinks` strongest links, and removing any hidden nodes
 * that lose all incident links.
 */
export function pruneChampionLinks(
  champion: Champion,
  { minWeight = 0.05, minLinks = 40 }: PruneLinksOptions = {}
): Champion {
  const cloned = structuredClone(champion)
  const factoryOptions = cloned.genome.factoryOptions as
    | LinkFactoryShape
    | undefined
  if (factoryOptions === undefined) return cloned
  const links = factoryOptions.links
  if (!Array.isArray(links) || links.length <= minLinks) {
    return cloned
  }

  const floor = Math.max(0, Math.min(minLinks, links.length))
  const getWeight = (entry: unknown): number => {
    if (isLinkTuple(entry)) return entry[2]
    if (isLinkObject(entry)) return entry.weight
    return 0
  }

  const ranked = links
    .map((entry, index) => ({ index, absWeight: Math.abs(getWeight(entry)) }))
    .sort((a, b) => b.absWeight - a.absWeight || a.index - b.index)

  const keep = new Set<number>()

  // 1. Preserve at least the strongest incoming link for every output node present.
  const outputsCovered = new Set<number>()
  for (const { index } of ranked) {
    const entry = links[index]
    if (isLinkTuple(entry) && typeof entry[1] === 'number') {
      const toKey = entry[1]
      if (
        nodeKeyToType(toKey) === NodeType.Output &&
        !outputsCovered.has(toKey)
      ) {
        outputsCovered.add(toKey)
        keep.add(index)
      }
    }
  }

  // 2. Keep all links at or above `minWeight`.
  for (const { index, absWeight } of ranked) {
    if (absWeight >= minWeight) keep.add(index)
  }

  // 3. Enforce the `minLinks` floor with the strongest remaining links.
  if (keep.size < floor) {
    for (const { index } of ranked) {
      if (keep.size >= floor) break
      keep.add(index)
    }
  }

  if (keep.size === links.length) {
    return cloned
  }

  const keptLinks = links.filter((_, index) => keep.has(index))
  factoryOptions.links = keptLinks

  // Clean up hidden nodes that no longer appear in any kept link.
  const hiddenNodes = factoryOptions.hiddenNodes
  if (Array.isArray(hiddenNodes) && hiddenNodes.length > 0) {
    const usedNodes = new Set<number>()
    for (const entry of keptLinks) {
      if (isLinkTuple(entry)) {
        if (typeof entry[0] === 'number') usedNodes.add(entry[0])
        if (typeof entry[1] === 'number') usedNodes.add(entry[1])
      }
    }
    factoryOptions.hiddenNodes = hiddenNodes.filter((nodeData) => {
      const id =
        typeof nodeData === 'number'
          ? nodeData
          : Array.isArray(nodeData) && typeof nodeData[0] === 'number'
            ? nodeData[0]
            : undefined
      if (id === undefined) return true
      return usedNodes.has(toNodeKey(NodeType.Hidden, id))
    })
  }

  return cloned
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
 * Deals optimizer candidates into world evaluation tasks while keeping mirror pairs
 * `(2i, 2i + 1)` together in the same world for Common Random Numbers.
 */
export function buildPolishWorlds(
  candidates: readonly Float64Array[],
  stepRng: ReturnType<typeof createRNG>,
  rounds: number,
  worldSize: number
): WorldEvaluationTask[] {
  const evenPop = Math.max(2, candidates.length - (candidates.length % 2))
  const evenWorld = Math.max(2, worldSize - (worldSize % 2))
  const pairCount = evenPop / 2
  const pairsPerWorld = Math.max(1, Math.floor(evenWorld / 2))
  const tasks: WorldEvaluationTask[] = []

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
      const weights: Float64Array[] = []
      for (const p of groupPairs) {
        const pos = candidates[2 * p]
        const neg = candidates[2 * p + 1]
        if (pos !== undefined && neg !== undefined) {
          indices.push(2 * p, 2 * p + 1)
          weights.push(pos, neg)
        }
      }
      tasks.push({
        round,
        worldIndex,
        indices,
        weights,
        seed: stepRng.derive(`r:${round}:w:${worldIndex}`).toSeed(),
      })
      worldIndex++
    }
  }

  return tasks
}

function applyPolishWorldScores(
  fitnesses: Float64Array,
  tasks: readonly WorldEvaluationTask[],
  worldScores: readonly (readonly number[])[],
  rounds: number
): void {
  for (let t = 0; t < tasks.length; t++) {
    const task = tasks[t]
    const scores = worldScores[t]
    if (task === undefined || scores === undefined) continue
    for (let j = 0; j < task.indices.length; j++) {
      const idx = task.indices[j]
      if (idx !== undefined) {
        fitnesses[idx] = (fitnesses[idx] ?? 0) + (scores[j] ?? 0) / rounds
      }
    }
  }
}

function evaluatePolishWorldsBatch(
  tasks: readonly WorldEvaluationTask[],
  algorithm: ReturnType<typeof algorithmById>,
  champion: Champion,
  goalName: GoalName,
  flightsPerWorld: number,
  worldId: WorldId | undefined,
  maxTicks: number | undefined
): number[][] {
  const groups = tasks.map((task) =>
    task.weights.map((weights) =>
      championExecutor(algorithm, withLinkWeights(champion, weights))
    )
  )
  const seeds = tasks.map((task) => task.seed)
  return scoreTogetherBatch(groups, GOALS[goalName], flightsPerWorld, seeds, {
    ...(maxTicks !== undefined && { maxTicks }),
    ...(worldId !== undefined && { world: worldOf(worldId) }),
  })
}

function finalizePolishStep(
  champion: Champion,
  opt: ContinuousOptimizer,
  fitnesses: Float64Array,
  completedSteps: number,
  startedAt: number,
  preserveGeneration: boolean
): PolishStepReport {
  opt.tell(fitnesses)
  let sum = 0
  for (let i = 0; i < fitnesses.length; i++) sum += fitnesses[i] ?? 0
  const meanFitness = sum / Math.max(1, fitnesses.length)
  const generation = preserveGeneration
    ? champion.generation
    : champion.generation + completedSteps
  const nextChampion = withLinkWeights(
    champion,
    opt.mean,
    opt.bestFitness,
    generation
  )

  return {
    step: opt.step,
    meanFitness,
    bestFitness: opt.bestFitness,
    champion: nextChampion,
    elapsedMs: performance.now() - startedAt,
  }
}

/**
 * Runs a single asynchronous continuous-optimizer step, fanning all world tasks
 * out in parallel via `evaluateWorld`.
 */
export async function polishStepAsync(
  champion: Champion,
  opt: ContinuousOptimizer,
  stepRng: ReturnType<typeof createRNG>,
  evaluateWorld: EvaluateWorldFn,
  completedSteps: number,
  {
    populationSize = 100,
    rounds = 4,
    worldSize = 20,
    preserveGeneration = false,
    startedAt = performance.now(),
  }: PolishStepOptions = {}
): Promise<PolishStepReport> {
  const evenPop = Math.max(2, populationSize - (populationSize % 2))
  const candidates = opt.ask(evenPop, stepRng)
  const tasks = buildPolishWorlds(candidates, stepRng, rounds, worldSize)
  const worldScores = await Promise.all(
    tasks.map((task) => Promise.resolve(evaluateWorld(task)))
  )
  const fitnesses = new Float64Array(evenPop)
  applyPolishWorldScores(fitnesses, tasks, worldScores, rounds)
  return finalizePolishStep(
    champion,
    opt,
    fitnesses,
    completedSteps,
    startedAt,
    preserveGeneration
  )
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
    maxTicks,
    sigma = 0.15,
    steps = 20,
    secondsLimit,
    seed = 'snes-polish',
    onStep,
  }: PolishOptions = {}
): PolishResult {
  const evenPop = Math.max(2, populationSize - (populationSize % 2))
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
    const tasks = buildPolishWorlds(candidates, stepRng, rounds, worldSize)
    const worldScores =
      getAcceleratedRunner()?.flyTogetherBatch !== undefined
        ? evaluatePolishWorldsBatch(
            tasks,
            algorithm,
            champion,
            goalName,
            flightsPerWorld,
            worldId,
            maxTicks
          )
        : tasks.map((task) => {
            const groupExecutors = task.weights.map((weights) =>
              championExecutor(algorithm, withLinkWeights(champion, weights))
            )
            return evaluateGroup(groupExecutors, {
              rng: createRNG(task.seed),
            })
          })
    const fitnesses = new Float64Array(evenPop)
    applyPolishWorldScores(fitnesses, tasks, worldScores, rounds)
    completedSteps++

    const report = finalizePolishStep(
      champion,
      opt,
      fitnesses,
      completedSteps,
      startedAt,
      false
    )
    latestChampion = report.champion
    onStep?.(report)
  }

  return {
    champion: latestChampion,
    steps: completedSteps,
    elapsedMs: performance.now() - startedAt,
    state: opt.toState(),
  }
}

export interface HofPolishResult extends PolishResult {
  /** Whether the polished clone strictly beat the unpolished champion. */
  accepted: boolean
  /** The genome to add to the Hall-of-Fame sparring pool (always the stronger of the two). */
  winner: Champion
}

/**
 * Clones a champion, runs a short gated SNES polish for the Rolling Hall-of-Fame sparring pool,
 * and returns the polished clone as `winner` only when it strictly improves over `champion.fitness`.
 * The original `champion` and NEAT population are never mutated.
 */
export function polishChampionForHof(
  champion: Champion,
  options: PolishOptions = {}
): HofPolishResult {
  const result = polishChampion(structuredClone(champion), {
    steps: 4,
    sigma: 0.1,
    ...options,
  })
  const accepted = result.champion.fitness > champion.fitness
  return {
    ...result,
    accepted,
    winner: accepted ? result.champion : champion,
  }
}

/**
 * Asynchronous version of `polishChampion` that evaluates all worlds in each step
 * concurrently via `Promise.all` (or via a caller-supplied `evaluateWorld` callback).
 *
 * Mirror pairs `(2i, 2i + 1)` are always placed in the same world for Common Random Numbers.
 */
export async function polishChampionAsync(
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
    maxTicks,
    sigma = 0.15,
    steps = 20,
    secondsLimit,
    seed = 'snes-polish',
    onStep,
    evaluateWorld,
    preserveGeneration = false,
  }: PolishAsyncOptions = {}
): Promise<PolishResult> {
  const initialWeights = extractLinkWeights(champion)
  const opt = createOptimizer(optimizerName, initialWeights, sigma, state)
  const rng = createRNG(seed)

  let worldEvaluator = evaluateWorld
  let batchEvaluator:
    | ((tasks: readonly WorldEvaluationTask[]) => number[][])
    | undefined
  if (worldEvaluator === undefined) {
    const flightsPerWorld = Math.max(1, Math.round(games / rounds))
    const algorithm = algorithmById(champion.algorithm)
    if (getAcceleratedRunner()?.flyTogetherBatch !== undefined) {
      batchEvaluator = (tasks) =>
        evaluatePolishWorldsBatch(
          tasks,
          algorithm,
          champion,
          goalName,
          flightsPerWorld,
          worldId,
          maxTicks
        )
    }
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
    worldEvaluator = (task) => {
      const groupExecutors = task.weights.map((weights) =>
        championExecutor(algorithm, withLinkWeights(champion, weights))
      )
      return evaluateGroup(groupExecutors, {
        rng: createRNG(task.seed),
      })
    }
  }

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
    completedSteps++
    let report: PolishStepReport
    if (batchEvaluator !== undefined) {
      const evenPop = Math.max(2, populationSize - (populationSize % 2))
      const candidates = opt.ask(evenPop, stepRng)
      const tasks = buildPolishWorlds(candidates, stepRng, rounds, worldSize)
      const worldScores = batchEvaluator(tasks)
      const fitnesses = new Float64Array(evenPop)
      applyPolishWorldScores(fitnesses, tasks, worldScores, rounds)
      report = finalizePolishStep(
        champion,
        opt,
        fitnesses,
        completedSteps,
        startedAt,
        preserveGeneration
      )
    } else {
      report = await polishStepAsync(
        champion,
        opt,
        stepRng,
        worldEvaluator,
        completedSteps,
        {
          populationSize,
          rounds,
          worldSize,
          preserveGeneration,
          startedAt,
        }
      )
    }
    latestChampion = report.champion
    onStep?.(report)
  }

  return {
    champion: latestChampion,
    steps: completedSteps,
    elapsedMs: performance.now() - startedAt,
    state: opt.toState(),
  }
}
