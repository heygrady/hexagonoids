import { type Board, getValidMoves, minimaxAI } from '@heygrady/tictactoe-game'
import { describe, expect, it } from 'vite-plus/test'

import { rateOpponent } from '../../src/components/tictactoe/rateOpponent'

const network = (forward: (input: ArrayLike<number>) => number[]) => ({
  forward,
  forwardBatch: (batch: ArrayLike<number>[]) => batch.map(forward),
})

describe('rateOpponent', () => {
  it('gives 1000 to a network that takes any free square', () => {
    const undecided = network(() => new Array(9).fill(Number.NaN))
    const { rating, lossToRandom } = rateOpponent(undecided)
    expect(rating.rating).toBeCloseTo(1000)
    expect(lossToRandom).toBeGreaterThan(0.4)
  })

  it('gives much more to a network that never loses', () => {
    const perfect = network((input) => {
      const board: Board = [0, 0, 0, 0, 0, 0, 0, 0, 0]
      for (const square of board.keys()) {
        if (input[square] === 1) board[square] = 1
        else if (input[square + 9] === 1) board[square] = -1
      }
      // `neatAI` shows an empty board as one that is full of the opponent's pieces.
      if (getValidMoves(board).length === 0) board.fill(0)
      const [, move] = minimaxAI(board, 1)
      return board.map((_, square) => (square === move ? 1 : 0))
    })
    const { rating, lossToRandom } = rateOpponent(perfect)
    expect(lossToRandom).toBe(0)
    expect(rating.rating).toBeGreaterThan(1400)
  })
})
