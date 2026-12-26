import type {
  Environment,
  EnvironmentDescription,
} from '@neat-evolution/environment'
import type { PartialEvaluationContext } from '@neat-evolution/evaluation-runtime'
import type { StaticExecutor } from '@neat-evolution/executor'
import { createRNG } from '@neat-evolution/utils'

import { INPUT_COUNT, OUTPUT_COUNT } from './encoding/layout.js'
import { type GoalName, GOALS } from './evaluation/goals.js'
import { flyForGoal } from './evaluation/simulateGame.js'

export interface HexagonoidsEnvironmentConfig {
  /** What the networks are trained for. */
  goal: GoalName
  /** How many games each network flies. */
  games: number
  /** A flight stops after this many steps, if the ship still flies then. */
  maxTicks: number
}

export const DEFAULT_HEXAGONOIDS_ENVIRONMENT_CONFIG: HexagonoidsEnvironmentConfig =
  { goal: 'miner', games: 8, maxTicks: 18_000 }

/** Scores a network with what its flight is worth for the goal, until its first crash, on average over its games. */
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
    const { goal, games, maxTicks } = this.config
    const rng = context?.rng ?? createRNG('default-seed')
    let points = 0
    for (let game = 0; game < games; game++) {
      // Not text after `toSeed()`: createRNG ignores that, and all games would be the same one.
      const seed = rng.derive(`game:${game}`).toSeed()
      points += flyForGoal(executor, GOALS[goal], seed, maxTicks)
    }
    return points / games
  }

  toFactoryOptions(): HexagonoidsEnvironmentConfig {
    return { ...this.config }
  }
}
