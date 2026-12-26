import {
  type Board,
  boardToKey,
  checkState,
  getInitialBoard,
  type Player,
} from '@heygrady/tictactoe-game'

import { boardAfter } from './positionValue.js'
import type { Policy } from './toPolicy.js'

/** The chance of each result. The three add up to 1. */
export interface GameChances {
  /** The player who starts wins */
  firstWins: number
  /** Nobody wins */
  draw: number
  /** The other player wins */
  secondWins: number
}

/**
 * Plays every game that can happen between two players and adds up their chances, so the answer is
 * exact and has no luck in it.
 * @param {Policy} first - The player who starts
 * @param {Policy} second - The other player
 * @param {Board} [start] - A board to start from, with the first player to move
 * @returns {GameChances} The chance of each result
 */
export function playEveryGame(
  first: Policy,
  second: Policy,
  start: Board = getInitialBoard()
): GameChances {
  const known = new Map<number, GameChances>()

  const walk = (board: Board, player: Player): GameChances => {
    const key = boardToKey(board)
    const hit = known.get(key)
    if (hit !== undefined) {
      return hit
    }

    const [isWin, isDraw, winner] = checkState(board)
    const result: GameChances = { firstWins: 0, draw: 0, secondWins: 0 }
    if (isWin) {
      result[winner === 1 ? 'firstWins' : 'secondWins'] = 1
    } else if (isDraw) {
      result.draw = 1
    } else {
      const policy = player === 1 ? first : second
      for (const [move, chance] of policy(board, player)) {
        const next = walk(
          boardAfter(board, move, player),
          player === 1 ? -1 : 1
        )
        result.firstWins += chance * next.firstWins
        result.draw += chance * next.draw
        result.secondWins += chance * next.secondWins
      }
    }
    known.set(key, result)
    return result
  }

  return walk(start, 1)
}
