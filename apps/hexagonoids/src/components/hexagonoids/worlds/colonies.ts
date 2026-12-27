import type { WorldId } from '@heygrady/hexagonoids-engine'
import type { GoalName } from '@heygrady/hexagonoids-environment'

import type { OpponentLook } from '../ship/shipShapes'

/** A world with pilots of its own. The first of them came from Earth, where the envoys of all colonies meet in the arena. */
export type ColonyId = Exclude<WorldId, 'earth'>

interface Colony {
  /** What its pilots are trained for. */
  goal: GoalName
  /** What all of them fly. */
  look: OpponentLook
}

/**
 * The colonies, in the order of a first journey. There are seven ships for the ten of them, so three are there twice.
 */
export const COLONIES = {
  moon: { goal: 'miner', look: 'diamond' },
  mars: { goal: 'hunter', look: 'wing' },
  venus: { goal: 'generalist', look: 'swallow' },
  mercury: { goal: 'hunter', look: 'glider' },
  io: { goal: 'miner', look: 'ray' },
  jupiter: { goal: 'generalist', look: 'manta' },
  titan: { goal: 'hunter', look: 'glider' },
  saturn: { goal: 'miner', look: 'swallow' },
  neptune: { goal: 'generalist', look: 'fork' },
  pluto: { goal: 'hunter', look: 'diamond' },
} as const satisfies Record<ColonyId, Colony>

export const COLONY_IDS = Object.keys(COLONIES) as ColonyId[]

export const isColony = (value: unknown): value is ColonyId =>
  typeof value === 'string' && Object.hasOwn(COLONIES, value)
