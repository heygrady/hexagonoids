import type { FitnessBreakdown, GauntletBreakdown } from './calculateFitness.js'

/** Metric: full gauntlet breakdown (one per evaluate() call). */
export const METRIC_GAUNTLET_BREAKDOWN = 'gauntlet.breakdown'

/** Metric: per-episode fitness breakdown (one per episode). */
export const METRIC_EPISODE_FITNESS = 'episode.fitness'

/** Metric names and their exact values emitted by Hexagonoids evaluation. */
export interface HexagonoidsMetricMap {
  [METRIC_GAUNTLET_BREAKDOWN]: GauntletBreakdown
  [METRIC_EPISODE_FITNESS]: FitnessBreakdown
}
