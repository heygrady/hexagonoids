import { createRNG } from '@neat-evolution/utils'

import type { Mover } from './createMover.js'
import { firstPosition, type Position } from './positions.js'

/** What a draw is worth. A loss is 0 and a win is 1. */
const DRAW = 0.8

/**
 * How often a network, as the opponent, takes any free square instead of its own choice. Without
 * this, two networks play the same few games again and again.
 */
const SLIPS = 0.25

/** The most moves in a game. */
const MOVES = 9

/** One match, which can be played again exactly. */
export interface MatchSetup {
  /** Decides all the luck: the slips, and which square is taken when several are equal. */
  seed: string
  /** The seat of the player, 0 or 1. Seat 0 starts. */
  seat: number
  /** The opponent. When left out, it takes any free square. */
  opponent?: Mover | undefined
}

/**
 * Plays the same match with each of the players in turn.
 * @param {readonly Mover[]} players - The players
 * @param {MatchSetup} match - The match
 * @returns {number[]} The result of each player: 1 for a win, 0.8 for a draw and 0 for a loss
 */
export function playMatch(
  players: readonly Mover[],
  { seed, seat, opponent }: MatchSetup
): number[] {
  const rng = createRNG(seed)
  const luck = Array.from({ length: MOVES }, () => ({
    slips: opponent === undefined || rng.gen() < SLIPS,
    draw: rng.gen(),
  }))
  const side = seat === 0 ? 1 : -1

  return players.map((player) => {
    let position = firstPosition()
    for (const { slips, draw } of luck) {
      if (position.result !== undefined) break
      let squares = position.free
      if (position.player === side) squares = player(position)
      else if (!slips && opponent !== undefined) squares = opponent(position)
      position = take(position, squares, draw)
    }
    if (position.result === 0) return DRAW
    return position.result === side ? 1 : 0
  })
}

function take(
  position: Position,
  squares: readonly number[],
  draw: number
): Position {
  const square = squares[Math.floor(draw * squares.length)]
  const next = square === undefined ? undefined : position.next[square]
  if (next === undefined) {
    throw new Error(`Square ${square} cannot be taken`)
  }
  return next
}
