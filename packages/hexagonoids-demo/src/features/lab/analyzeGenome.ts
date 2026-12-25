import {
  aggregateMetrics,
  computePossibleDeaths,
  createNeatAgent,
  evaluateFullGameFitness,
  type FitnessWeights,
  type GateConfig,
  type RawMetrics,
  simulateGame,
  weightedFitnessSum,
} from '@heygrady/hexagonoids-environment'

import { mean } from '../../evaluation/metrics.js'
import { generationSeedPack } from '../../evaluation/seedSchedule.js'
import { loadGenome } from '../../persistence/loadGenome.js'
import type { GenomeBehavior, ScoringMethod } from './types.js'

export interface AnalysisOptions {
  seedsPerGenome: number
  maxTicks: number
  dtMs: number
  baseSeed: string
  /** How training scored the games. With both, the production fitness is scored in that way. */
  fitnessWeights?: FitnessWeights | undefined
  gateConfig?: GateConfig | undefined
}

export interface GenomeAnalysis {
  behavior: GenomeBehavior
  /** One for each game. */
  metrics: RawMetrics[]
}

function shannonEntropy(fractions: number[]): number {
  let h = 0
  for (const p of fractions) {
    if (p > 0) {
      h -= p * Math.log2(p)
    }
  }
  return h
}

/**
 * Lets one saved genome play and describes how it does that.
 * @param {string} pathname - The file of the genome
 * @param {number} index - Chooses the games. Another index gives other games
 * @param {AnalysisOptions} options - The games and how they are scored
 * @returns {GenomeAnalysis} Its behavior, and the metrics of each game
 */
export function analyzeGenome(
  pathname: string,
  index: number,
  options: AnalysisOptions
): GenomeAnalysis {
  const { seedsPerGenome, maxTicks, dtMs, fitnessWeights, gateConfig } = options
  const { champion, executor } = loadGenome(pathname)
  const agent = createNeatAgent()
  const simulation = { maxTicks, dtMs, useFastThrust: true }
  const metrics = generationSeedPack(
    index,
    seedsPerGenome,
    `${options.baseSeed}:analysis`
  ).map((seed) => simulateGame(agent, simulation, seed, executor))

  // Fitness is computed for each game and then averaged. Summed deaths can exceed the possible
  // deaths of one game, which would make the survival term 0.
  const fitness = metrics.map((game) =>
    fitnessWeights != null && gateConfig != null
      ? weightedFitnessSum(game, fitnessWeights, gateConfig, {
          possibleDeaths: computePossibleDeaths(game.elapsedTicks, dtMs),
          dtMs,
        })
      : evaluateFullGameFitness(game, dtMs)
  )

  const total = aggregateMetrics(metrics)
  const n = metrics.length
  const alive = total.aliveFrames || 1

  const thrustPct = total.thrustFrames / alive
  const firePct = total.fireFrames / alive
  const leftPct = total.leftFrames / alive
  const rightPct = total.rightFrames / alive
  const actions = [thrustPct, firePct, leftPct, rightPct]
  const actionSum = actions.reduce((a, b) => a + b, 0)
  const idleFrames =
    alive - Math.max(total.thrustFrames, total.leftFrames, total.rightFrames)

  const behavior: GenomeBehavior = {
    generation: champion.generation,
    trainingFitness: champion.fitness,
    action: {
      thrustPct,
      firePct,
      leftPct,
      rightPct,
      entropy: shannonEntropy(
        actions.map((pct) => (actionSum > 0 ? pct / actionSum : 0.25))
      ),
    },
    movement: {
      distanceTraveled: total.distanceTraveled / n,
      uniqueCells: Math.round(total.uniqueCellsVisited / n),
      idlePct: Math.max(0, idleFrames) / alive,
    },
    engagement: { framesWithRocksInSOIPct: total.framesWithRocksInSOI / alive },
    scoring: { productionFitness: mean(fitness), alternativeScores: {} },
    rocksDestroyed: total.rocksDestroyed / n,
    accuracy: total.accuracy,
    deaths: total.deaths / n,
    score: total.score / n,
  }
  return { behavior, metrics }
}

/**
 * Adds the scores of a profile's own scoring methods. They are functions, so workers cannot do it.
 * @param {GenomeAnalysis} analysis - What `analyzeGenome` returned
 * @param {Record<string, ScoringMethod>} scoringMethods - The methods by name
 * @returns {GenomeBehavior} The behavior with the scores
 */
export function applyScoringMethods(
  { behavior, metrics }: GenomeAnalysis,
  scoringMethods: Record<string, ScoringMethod> = {}
): GenomeBehavior {
  const { generation, scoring } = behavior
  const alternativeScores = Object.fromEntries(
    Object.entries(scoringMethods).map(([name, score]) => [
      name,
      mean(metrics.map((game) => score(game, { generation }))),
    ])
  )
  return { ...behavior, scoring: { ...scoring, alternativeScores } }
}
