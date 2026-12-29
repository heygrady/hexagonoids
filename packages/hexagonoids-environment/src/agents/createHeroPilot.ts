import type { Pilot } from '@heygrady/hexagonoids-engine'

import { createNetworkPilot, type PilotGame } from './createNetworkPilot.js'
import type { Hands } from './neatAgent.js'
import type { StaticExecutor } from './types.js'

/**
 * A pilot for the arena that takes the newest network each time it gets a new ship. `pick` gives that network. While
 * there is none yet, `standIn` flies.
 */
export function createHeroPilot(
  pick: () => StaticExecutor | undefined,
  standIn: Pilot,
  game: PilotGame,
  hands?: () => Hands | undefined
): Pilot {
  let shipId: string | null = null
  let pilot = standIn
  return {
    fly: (state, playerId) => {
      const current = state.players.get(playerId)?.shipId ?? null
      if (current !== null && current !== shipId) {
        const hero = pick()
        pilot =
          hero === undefined
            ? standIn
            : createNetworkPilot(hero, game, hands?.())
      }
      shipId = current
      return pilot.fly(state, playerId)
    },
  }
}
