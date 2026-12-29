import { type WorldId, worldOf } from '@heygrady/hexagonoids-engine'
import type {
  Environment,
  EnvironmentDescription,
} from '@neat-evolution/environment'
import type { PartialEvaluationContext } from '@neat-evolution/evaluation-runtime'
import type { StaticExecutor } from '@neat-evolution/executor'
import { createRNG } from '@neat-evolution/utils'

import { INPUT_COUNT, OUTPUT_COUNT } from './encoding/layout.js'
import { scoreTogether } from './evaluation/flyTogether.js'
import { type GoalName, GOALS } from './evaluation/goals.js'
import { flyForGoal } from './evaluation/simulateGame.js'

export interface HexagonoidsEnvironmentConfig {
  /** What the networks are trained for. */
  goal: GoalName
  /** How many flights each network has in one evaluation. */
  games: number
  /** A flight stops after this many steps, if the ship still flies then. Without it, there is a limit for each kind of game. */
  maxTicks?: number | undefined
  /** The world on which networks fly together. Home by default. */
  world?: WorldId | undefined
  /** Rock density for group training arenas in Home-equivalent large rocks. Defaults to High density (80). */
  globeRocks?: number | undefined
}

export const DEFAULT_HEXAGONOIDS_ENVIRONMENT_CONFIG: HexagonoidsEnvironmentConfig =
  { goal: 'miner', games: 8 }

/** Scores a network with what its flights are worth for the goal, on average. A flight ends at the first crash. */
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

  /** One network, alone in the arena. */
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

  /** Networks that fly in one arena, as opponents of each other. */
  evaluateGroup(
    executors: StaticExecutor[],
    context?: PartialEvaluationContext
  ): number[] {
    const { goal, games, maxTicks, world, globeRocks } = this.config
    const seed = (context?.rng ?? createRNG('default-seed')).toSeed()
    return scoreTogether(executors, GOALS[goal], games, seed, {
      ...(maxTicks !== undefined && { maxTicks }),
      ...(world !== undefined && { world: worldOf(world) }),
      ...(globeRocks !== undefined && { globeRocks }),
    })
  }

  toFactoryOptions(): HexagonoidsEnvironmentConfig {
    return { ...this.config }
  }
}
