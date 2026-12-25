import {
  type Board,
  boardToKey,
  checkState,
  getInitialBoard,
  getValidMoves,
  type Player,
  type PlayerFn,
} from '@heygrady/tictactoe-game'

import { perfectMover, randomMover } from './movers.js'
import { playEveryGame } from './playEveryGame.js'
import { boardAfter, moveValue, positionValue } from './positionValue.js'
import { type Policy, toPolicy } from './toPolicy.js'

/** How good a player is. Every number is exact. */
export interface ExamResult {
  /**
   * The chance to lose to an opponent that takes any free square, over both sides. It is 0 only if
   * no opponent at all can beat the player.
   */
  lossToRandom: number
  /** What it gets on average from such an opponent: a win counts 1 and a draw 0.5. */
  scoreAgainstRandom: number
  /** The chance to lose to an opponent that never makes a mistake, over both sides. */
  lossToPerfect: number
  /** `lossToRandom` when the player starts. */
  lossToRandomAsFirst: number
  /** `lossToRandom` when the opponent starts. */
  lossToRandomAsSecond: number
  /** Positions that an opponent can bring the player to, on the player's turn. */
  positions: number
  /** Those of them where the player may turn a win into a draw, or worse. */
  blunders: number
}

/**
 * Visits every position that an opponent can bring the player to, and counts the mistakes.
 * @param {Policy} policy - The player
 * @param {Player} me - The side that the player plays. Side 1 starts.
 * @returns {[number, number]} The number of positions, and of those with a mistake
 */
function countBlunders(
  policy: Policy,
  me: Player
): [positions: number, blunders: number] {
  const seen = new Set<number>()
  let positions = 0
  let blunders = 0

  const visit = (board: Board, player: Player): void => {
    const key = boardToKey(board)
    const [isWin, isDraw] = checkState(board)
    if (isWin || isDraw || seen.has(key)) {
      return
    }
    seen.add(key)

    let moves = getValidMoves(board)
    if (player === me) {
      moves = policy(board, me).map(([move]) => move)
      const best = positionValue(board, me)
      positions++
      if (moves.some((move) => moveValue(board, move, me) < best)) {
        blunders++
      }
    }
    for (const move of moves) {
      visit(boardAfter(board, move, player), player === 1 ? -1 : 1)
    }
  }

  visit(getInitialBoard(), 1)
  return [positions, blunders]
}

/**
 * Measures how good a player is, by following every reply that an opponent could make, from both
 * sides.
 *
 * Use it to measure, and never as the score for training. It knows the perfect answer to every
 * position, and the games that this project trains for have none.
 * @param {PlayerFn} playerFn - The player to measure
 * @returns {ExamResult} The exact result
 */
export function takeExam(playerFn: PlayerFn): ExamResult {
  const policy = toPolicy(playerFn)
  const asFirst = playEveryGame(policy, randomMover)
  const asSecond = playEveryGame(randomMover, policy)
  const lossToRandomAsFirst = asFirst.secondWins
  const lossToRandomAsSecond = asSecond.firstWins
  const lossToPerfect =
    (playEveryGame(policy, perfectMover).secondWins +
      playEveryGame(perfectMover, policy).firstWins) /
    2
  const [positionsAsFirst, blundersAsFirst] = countBlunders(policy, 1)
  const [positionsAsSecond, blundersAsSecond] = countBlunders(policy, -1)

  return {
    lossToRandom: (lossToRandomAsFirst + lossToRandomAsSecond) / 2,
    scoreAgainstRandom:
      (asFirst.firstWins +
        asFirst.draw / 2 +
        asSecond.secondWins +
        asSecond.draw / 2) /
      2,
    lossToPerfect,
    lossToRandomAsFirst,
    lossToRandomAsSecond,
    positions: positionsAsFirst + positionsAsSecond,
    blunders: blundersAsFirst + blundersAsSecond,
  }
}
