import { takeExam } from '@heygrady/tictactoe-environment'
import { neatAI } from '@heygrady/tictactoe-game'
import type { StaticExecutor } from '@neat-evolution/executor'

import { GLICKO_DEFAULT_VOL } from './constants/glickoSettings.js'
import type { Rating } from './stores/game/GameState.js'

/** The rating of somebody who takes any free square. */
const RANDOM_RATING = 1000

/** The opponent's rating is worked out from all games that can happen, so it is almost certain. */
const OPPONENT_RD = 30

/**
 * Measures an opponent by every game that it could play against somebody who takes any free square.
 * So ratings mean the same in every training. A perfect player gets about 1470.
 * @param {StaticExecutor} executor - The opponent's network
 * @returns {object} Its rating, and its chance to lose such a game
 */
export const rateOpponent = (
  executor: StaticExecutor
): { rating: Rating; lossToRandom: number } => {
  const { scoreAgainstRandom, lossToRandom } = takeExam(
    (board, player, options) => neatAI(board, player, { ...options, executor })
  )
  const odds = scoreAgainstRandom / (1 - scoreAgainstRandom)
  return {
    rating: {
      rating: RANDOM_RATING + 400 * Math.log10(odds),
      rd: OPPONENT_RD,
      vol: GLICKO_DEFAULT_VOL,
    },
    lossToRandom,
  }
}
