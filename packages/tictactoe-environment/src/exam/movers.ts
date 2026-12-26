import { getValidMoves } from '@heygrady/tictactoe-game'

import { moveValue, positionValue } from './positionValue.js'
import type { MoveChances, Policy } from './toPolicy.js'

const evenly = (moves: number[]): MoveChances =>
  moves.map((move) => [move, 1 / moves.length] as const)

/**
 * Takes any free square, each with the same chance. The game's `randomAI` is stronger: it takes a
 * win when it sees one, and often blocks.
 * @param {import('@heygrady/tictactoe-game').Board} board - The board
 * @returns {MoveChances} Every free square
 */
export const randomMover: Policy = (board) => evenly(getValidMoves(board))

/**
 * Never makes a mistake. It takes any of the moves that keep the best result, each with the same
 * chance, so it also plays the lines that set a trap.
 * @param {import('@heygrady/tictactoe-game').Board} board - The board
 * @param {import('@heygrady/tictactoe-game').Player} player - Whose turn it is
 * @returns {MoveChances} Every move without a mistake
 */
export const perfectMover: Policy = (board, player) => {
  const best = positionValue(board, player)
  return evenly(
    getValidMoves(board).filter(
      (move) => moveValue(board, move, player) === best
    )
  )
}
