import {
  type Board,
  boardToKey,
  checkState,
  getValidMoves,
  type Player,
} from '@heygrady/tictactoe-game'

/** What a position is worth to the player to move, if both play perfectly from there. */
export type PositionValue = 1 | 0 | -1

// Holds at most the 5,478 positions of the game, twice.
const known = new Map<number, PositionValue>()

/**
 * A number for a board together with whose turn it is.
 * @param {Board} board - The board
 * @param {Player} player - Whose turn it is
 * @returns {number} The same number only for the same board and turn
 */
export function turnKey(board: Board, player: Player): number {
  return boardToKey(board) * 2 + (player === 1 ? 1 : 0)
}

/**
 * The board after a move.
 * @param {Board} board - The board before the move
 * @param {number} move - The square
 * @param {Player} player - Who takes the square
 * @returns {Board} A new board
 */
export function boardAfter(board: Board, move: number, player: Player): Board {
  const next: Board = [...board]
  next[move] = player
  return next
}

/**
 * The value of a position for the player to move: 1 is a win, 0 a draw and -1 a loss.
 * @param {Board} board - The position
 * @param {Player} player - Whose turn it is
 * @returns {PositionValue} The value with perfect play from both sides
 */
export function positionValue(board: Board, player: Player): PositionValue {
  const key = turnKey(board, player)
  const hit = known.get(key)
  if (hit !== undefined) {
    return hit
  }

  const [isWin, isDraw] = checkState(board)
  let best: PositionValue = -1
  if (isDraw) {
    best = 0
  } else if (!isWin) {
    for (const move of getValidMoves(board)) {
      best = Math.max(best, moveValue(board, move, player)) as PositionValue
    }
  }
  // A finished game was won by the player who moved last, so it is lost for the player to move.
  known.set(key, best)
  return best
}

/**
 * The value of a move for the player who makes it: 1 is a win, 0 a draw and -1 a loss.
 * @param {Board} board - The position before the move
 * @param {number} move - The square
 * @param {Player} player - Who moves
 * @returns {PositionValue} The value with perfect play after the move
 */
export function moveValue(
  board: Board,
  move: number,
  player: Player
): PositionValue {
  const opponent: Player = player === 1 ? -1 : 1
  return (0 -
    positionValue(boardAfter(board, move, player), opponent)) as PositionValue
}
