import type {
  GameState,
  ManagedSpatialQueries,
  PlayerInputState,
} from '@heygrady/hexagonoids-engine'
import type { StaticExecutor } from '@neat-evolution/executor'
import type { RNG } from '@neat-evolution/utils'

export type { StaticExecutor } from '@neat-evolution/executor'

/**
 * Agent function signature. Reads game state, returns button presses.
 * Never mutates state directly.
 */
export type AgentFn = (
  state: GameState,
  playerId: string,
  context: AgentContext
) => PlayerInputState

export interface AgentContext {
  rng: RNG
  memory: Record<string, unknown>
  executor?: StaticExecutor | undefined
  spatialQueries?: Pick<ManagedSpatialQueries, 'queryRocksNear'> | undefined
}
