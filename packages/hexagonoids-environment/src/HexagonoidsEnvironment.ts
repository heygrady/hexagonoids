import type {
  Environment,
  EnvironmentDescription,
} from '@neat-evolution/environment'
import type { PartialEvaluationContext } from '@neat-evolution/evaluation-runtime'
import type { StaticExecutor } from '@neat-evolution/executor'

import { createNeatAgent } from './agents/neatAgent.js'
import { INPUT_COUNT, OUTPUT_COUNT } from './encoding/encodingPresets.js'
import { simulateGame } from './evaluation/simulateGame.js'

export interface HexagonoidsEnvironmentConfig {
  /** How many games each network flies. */
  games: number
  /** A flight stops after this many steps, if the ship still flies then. */
  maxTicks: number
}

export const DEFAULT_HEXAGONOIDS_ENVIRONMENT_CONFIG: HexagonoidsEnvironmentConfig =
  { games: 8, maxTicks: 18_000 }

/** Scores a network with the points that it makes until its first crash, on average over its games. */
export class HexagonoidsEnvironment implements Environment<HexagonoidsEnvironmentConfig> {
  public readonly description: EnvironmentDescription = {
    inputs: INPUT_COUNT,
    outputs: OUTPUT_COUNT,
  }
  public readonly isAsync = false
  private readonly config: HexagonoidsEnvironmentConfig

  constructor(config?: Partial<HexagonoidsEnvironmentConfig>) {
    this.config = { ...DEFAULT_HEXAGONOIDS_ENVIRONMENT_CONFIG, ...config }
  }

  evaluate(
    executor: StaticExecutor,
    context?: PartialEvaluationContext
  ): number {
    const { games, maxTicks } = this.config
    const seed = context?.rng?.toSeed() ?? 'default-seed'
    let points = 0
    for (let game = 0; game < games; game++) {
      points += simulateGame(
        createNeatAgent(),
        { maxTicks, spareShips: 0 },
        `${seed}:${game}`,
        executor
      ).score
    }
    return points / games
  }

  toFactoryOptions(): HexagonoidsEnvironmentConfig {
    return { ...this.config }
  }
}
