import type { StaticExecutor } from '@neat-evolution/executor'

import type { Position } from './positions.js'

/** A player in a match: the squares that it likes best in a position. One of them is taken. */
export type Mover = (position: Position) => readonly number[]

/**
 * Makes a player of a network. It works out its answer to a position once and keeps it. An agent
 * meets the same few positions in every match, so this makes matches about 18 times faster.
 * @param {StaticExecutor} executor - The network
 * @returns {Mover} The player. It makes the same moves as `neatAI`.
 */
export function createMover(executor: StaticExecutor): Mover {
  const known: (readonly number[] | undefined)[] = []
  return (position) => {
    let squares = known[position.index]
    if (squares === undefined) {
      squares = bestSquares(executor.forward(position.input), position)
      known[position.index] = squares
    }
    return squares
  }
}

function bestSquares(
  outputs: ArrayLike<number>,
  { free, output }: Position
): readonly number[] {
  let best = -Infinity
  let squares: number[] = []
  for (const square of free) {
    const value = outputs[output[square] ?? -1] ?? Number.NaN
    if (value > best) {
      best = value
      squares = [square]
    } else if (value === best) {
      squares.push(square)
    }
  }
  // Nothing is best when the network gives no numbers. `neatAI` takes any free square then.
  return squares.length > 0 ? squares : free
}
