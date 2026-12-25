import type {
  Environment,
  EnvironmentDescription,
} from '@neat-evolution/environment'
import type { PartialEvaluationContext } from '@neat-evolution/evaluation-runtime'
import type { StaticExecutor } from '@neat-evolution/executor'

import { evaluateGauntlet } from './evaluation/gauntletEvaluation.js'
import { playMatch } from './evaluation/playMatch.js'
import {
  mergeConfig,
  type TicTacToeEnvironmentConfig,
} from './TicTacToeEnvironmentConfig.js'
import { calculateNormalizationBounds } from './types/scoring.js'
import { createPlayerFromExecutor } from './utils/createPlayerFromExecutor.js'

export class TicTacToeEnvironment implements Environment<TicTacToeEnvironmentConfig> {
  public readonly description: EnvironmentDescription
  public readonly isAsync = false
  private readonly config: TicTacToeEnvironmentConfig

  constructor(config?: Partial<TicTacToeEnvironmentConfig>) {
    this.config = mergeConfig(config)
    this.description = {
      inputs: 18, // 9 squares for player's pieces, 9 for opponent's
      outputs: 9, // 9 possible moves
    }
  }

  /**
   * Plays one match between two networks, for a schedule that runs tournaments.
   * @param {StaticExecutor[]} executors - The two players
   * @param {PartialEvaluationContext} [context] - Has the random numbers for the match
   * @returns {number[]} Array of scores for each executor
   */
  evaluateGroup(
    executors: StaticExecutor[],
    context?: PartialEvaluationContext
  ): number[] {
    if (executors.length !== 2) {
      throw new Error(
        `A match has 2 players, but this one got ${executors.length}. Set matchPlayerSize to 2 in the schedule.`
      )
    }

    const [execA, execB] = executors as [StaticExecutor, StaticExecutor]

    const playerA = createPlayerFromExecutor(execA)
    const playerB = createPlayerFromExecutor(execB)

    const { positionWeights } = this.config
    const normalizationBounds = calculateNormalizationBounds(
      this.config.gameOutcomeScores,
      this.config.confidenceMultiplier
    )

    const result = playMatch(
      playerA,
      playerB,
      normalizationBounds,
      positionWeights,
      this.config.gameOutcomeScores,
      this.config.confidenceMultiplier,
      this.config.moveWeighting,
      { rng: context?.rng }
    )

    // Return scores in the *same order* as the executors were received.
    return [result.scoreA, result.scoreB]
  }

  /**
   * Evaluates a single genome against a gauntlet of built-in AI opponents.
   * Uses soft min-max normalization to scale scores to approximately 0-1 range
   * while allowing outliers to exceed bounds.
   * @param {StaticExecutor} executor - The network to evaluate
   * @param {PartialEvaluationContext} [context] - Has the random numbers for the games
   * @returns {number} Final weighted fitness score
   */
  evaluate(
    executor: StaticExecutor,
    context?: PartialEvaluationContext
  ): number {
    const player = createPlayerFromExecutor(executor)

    return evaluateGauntlet(
      player,
      this.config.gauntletOpponents,
      this.config.positionWeights,
      this.config.gameOutcomeScores,
      this.config.confidenceMultiplier,
      this.config.moveWeighting,
      { rng: context?.rng }
    )
  }

  toFactoryOptions(): TicTacToeEnvironmentConfig {
    return this.config
  }
}
