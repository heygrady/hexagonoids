import type { Pilot } from '@heygrady/hexagonoids-engine'

import { createNeatAgent, type Hands } from './neatAgent.js'
import type { AgentContext, StaticExecutor } from './types.js'

/** The parts of an engine that an agent needs. Both `createGame` and the reactive engine have them. */
export type PilotGame = Pick<AgentContext, 'rng'> &
  NonNullable<AgentContext['spatialQueries']>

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
    spatialQueries: game,
  }
  return { fly: (state, playerId) => agent(state, playerId, context) }
}
