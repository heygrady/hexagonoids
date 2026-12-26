import type { Pilot } from '@heygrady/hexagonoids-engine'

import { createNeatAgent, type Hands } from './neatAgent.js'
import type { AgentContext, StaticExecutor } from './types.js'

/** The part of a game that an agent needs, besides its state. */
export type PilotGame = Pick<AgentContext, 'rng'>

/** A pilot for the arena that asks a network what to do. */
export function createNetworkPilot(
  executor: StaticExecutor,
  game: PilotGame,
  hands?: Hands
): Pilot {
  const agent = createNeatAgent(hands)
  const context: AgentContext = {
    rng: game.rng,
    memory: {},
    executor,
  }
  return { fly: (state, playerId) => agent(state, playerId, context) }
}
