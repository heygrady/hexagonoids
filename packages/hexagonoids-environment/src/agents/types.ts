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

/**
 * What a neatAgent remembers during a game. Named constants prevent silent
 * breakage from string drift.
 */
export const MEMORY_SEEN_ROCKS = 'seenRocks'
export const MEMORY_INPUT_BUFFER = 'inputBuffer'
export const MEMORY_OBSERVATION_BUFFER = 'observationBuffer'
