import { type GameState, isOpponent } from '@heygrady/hexagonoids-engine'

import { lookOf } from '../ship/lookOf'
import type { ShipLook } from '../ship/shipShapes'

/** One player on the scoreboard. */
export interface ScoreLine {
  id: string
  look: ShipLook
  score: number
  /** Its ship was lost, and the next one has not come in yet. */
  isAway: boolean
  /** How many lines are above it. */
  place: number
}

/**
 * The opponents, always in the same order. The player's own points are in the corner already.
 *
 * With `ranked` the player is there too, and whoever has the most points is at the top. The lines are still in the order of the
 * game, the player last. Only `place` changes, so that the page can move them.
 */
export function scoreLines(state: GameState, ranked = false): ScoreLine[] {
  const players = [...state.players.values()]
  const shown = [
    ...players.filter(isOpponent),
    ...(ranked ? players.filter((player) => !isOpponent(player)) : []),
  ]
  // On equal points the player is above the others.
  const order = ranked
    ? shown.toReversed().toSorted((a, b) => b.score - a.score)
    : shown
  return shown.map((player) => ({
    id: player.id,
    look: lookOf(player),
    score: player.score,
    // The player has no ship then, and that is no news.
    isAway: isOpponent(player) && !player.alive,
    place: order.indexOf(player),
  }))
}

export function areSameLines(
  some: readonly ScoreLine[],
  others: readonly ScoreLine[]
): boolean {
  return (
    some.length === others.length &&
    some.every((line, i) => {
      const other = others[i]
      return (
        line.id === other?.id &&
        line.look === other.look &&
        line.score === other.score &&
        line.isAway === other.isAway &&
        line.place === other.place
      )
    })
  )
}
