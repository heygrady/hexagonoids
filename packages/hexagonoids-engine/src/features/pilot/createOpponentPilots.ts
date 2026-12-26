import { isOpponent } from '../engine/player/isOpponent.js'
import type { GameState, PlayerInputs } from '../engine/types.js'
import type { Pilot } from './pilot.js'

/**
 * Keeps a pilot for each opponent in a game, and says which keys they press. Call it once in every tick.
 * A new game gets new pilots.
 */
export function createOpponentPilots(
  createPilot: (playerId: string) => Pilot
): (state: GameState) => PlayerInputs {
  const pilots = new Map<string, Pilot>()
  let startedAt: number | null = null

  return (state) => {
    if (state.startedAt !== startedAt) {
      startedAt = state.startedAt
      pilots.clear()
    }
    const inputs: PlayerInputs = {}
    for (const player of state.players.values()) {
      if (!isOpponent(player)) continue
      let pilot = pilots.get(player.id)
      if (pilot === undefined) {
        pilot = createPilot(player.id)
        pilots.set(player.id, pilot)
      }
      inputs[player.id] = pilot.fly(state, player.id)
    }
    return inputs
  }
}
