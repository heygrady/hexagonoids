import {
  type GameState,
  isOpponent,
  type ShipState,
} from '@heygrady/hexagonoids-engine'

import { CRASH_MS } from './roundFlow'

const shipOf = (
  { players, ships }: GameState,
  playerId: string | undefined
): ShipState | undefined => ships.get(players.get(playerId ?? '')?.shipId ?? '')

/** The opponent with the most points whose ship flies. */
function findBest({ players }: GameState): string | undefined {
  const flying = [...players.values()].filter(
    (player) => isOpponent(player) && player.alive
  )
  return flying.toSorted((a, b) => b.score - a.score)[0]?.id
}

/**
 * Whom the player watches after a round of the arena, until there is a ship to fly again: the pilot with the most points. It
 * stays that one, until its ship is lost too. After each loss there is a moment to see the wreck, and then comes the next.
 *
 * Ask it before each picture. Undefined means that the camera stays where it is.
 */
export function createWatch(): (state: GameState) => ShipState | undefined {
  let watched: string | undefined
  let lostAt = 0

  return (state) => {
    const { endedAt, mode, nextRoundAt, now } = state
    if (mode === 'overseer') {
      const ship = shipOf(state, watched)
      if (ship !== undefined) {
        lostAt = now
        return ship
      }
      if (watched !== undefined && now - lostAt < CRASH_MS) return undefined
      watched = findBest(state)
      if (watched !== undefined) lostAt = now
      return shipOf(state, watched)
    }
    if (endedAt === null || state.rounds.length === 0 || nextRoundAt !== null) {
      watched = undefined
      return undefined
    }
    const ship = shipOf(state, watched)
    if (ship !== undefined) {
      lostAt = now
      return ship
    }
    if (now - Math.max(lostAt, endedAt) < CRASH_MS) return undefined
    watched = findBest(state)
    return shipOf(state, watched)
  }
}
