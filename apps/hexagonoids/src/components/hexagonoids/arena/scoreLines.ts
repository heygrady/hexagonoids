import { type GameState, isOpponent } from '@heygrady/hexagonoids-engine'

import { lookOf } from '../ship/lookOf'
import type { ShipLook } from '../ship/shipShapes'

/** One opponent on the scoreboard. */
export interface ScoreLine {
  id: string
  look: ShipLook
  score: number
  /** Its ship was lost, and the next one has not come in yet. */
  isAway: boolean
}

/** The opponents, always in the same order. */
export function scoreLines({ players }: GameState): ScoreLine[] {
  return [...players.values()].filter(isOpponent).map((player) => ({
    id: player.id,
    look: lookOf(player),
    score: player.score,
    isAway: !player.alive,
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
        line.isAway === other.isAway
      )
    })
  )
}
