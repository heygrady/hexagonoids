import {
  type Board,
  boardToInput,
  boardToKey,
  checkState,
  getInitialBoard,
  getValidMoves,
  type Player,
} from '@heygrady/tictactoe-game'

import { boardAfter } from '../exam/positionValue.js'

/** One position of the game, joined to the positions that can follow it. */
export interface Position {
  /** Counts the positions from 0, for tables. */
  readonly index: number
  /** Whose turn it is. Player 1 starts. */
  readonly player: Player
  /** The winner, or 0 for a draw. `undefined` while the game goes on. */
  readonly result: Player | 0 | undefined
  /** The squares that can be taken. */
  readonly free: readonly number[]
  /** The position after taking a square, by square. */
  readonly next: readonly (Position | undefined)[]
  /** What a network is shown. */
  readonly input: number[]
  /** The output of the network that stands for a square, by square. */
  readonly output: readonly number[]
}

let first: Position | undefined

/**
 * Builds every position that can happen, once. Matches then only follow links.
 * @returns {Position} The empty board, with player 1 to move
 */
export function firstPosition(): Position {
  if (first !== undefined) return first
  const known = new Map<number, Position>()

  const build = (board: Board, player: Player): Position => {
    const key = boardToKey(board)
    const hit = known.get(key)
    if (hit !== undefined) return hit

    const [isWin, isDraw, winner] = checkState(board)
    const isOver = isWin || isDraw
    const free = isOver ? [] : getValidMoves(board)
    const next: (Position | undefined)[] = new Array(9).fill(undefined)
    const position: Position = {
      index: known.size,
      player,
      result: isOver ? (winner ?? 0) : undefined,
      free,
      next,
      ...toInput(board, player),
    }
    known.set(key, position)
    for (const square of free) {
      next[square] = build(
        boardAfter(board, square, player),
        player === 1 ? -1 : 1
      )
    }
    return position
  }

  first = build(getInitialBoard(), 1)
  return first
}

/**
 * The same view of the board that `neatAI` gives a network.
 * @param {Board} board - The board
 * @param {Player} player - Whose turn it is
 * @returns {Pick<Position, 'input' | 'output'>} The input, and where to find the answer
 */
function toInput(
  board: Board,
  player: Player
): Pick<Position, 'input' | 'output'> {
  const squares: Board = [0, 1, 2, 3, 4, 5, 6, 7, 8]
  if (board.every((square) => square === 0)) {
    return {
      input: [...new Array(9).fill(0), ...new Array(9).fill(1)],
      output: squares,
    }
  }
  const [input, toBoard] = boardToInput(board, player)
  return { input, output: toBoard(squares) }
}
