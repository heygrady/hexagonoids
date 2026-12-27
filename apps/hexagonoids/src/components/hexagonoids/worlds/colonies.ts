import type { WorldId } from '@heygrady/hexagonoids-engine'
import type { GoalName } from '@heygrady/hexagonoids-environment'

import type { OpponentLook } from '../ship/shipShapes'

/** A world with pilots of its own. The first of them came from Home, where the envoys of all colonies meet in the arena. */
export type ColonyId = Exclude<WorldId, 'home'>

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
  pale: { goal: 'miner', look: 'diamond' },
  rust: { goal: 'hunter', look: 'wing' },
  haze: { goal: 'generalist', look: 'swallow' },
  cinder: { goal: 'hunter', look: 'glider' },
  brim: { goal: 'miner', look: 'ray' },
  magnus: { goal: 'generalist', look: 'manta' },
  amber: { goal: 'hunter', look: 'glider' },
  halo: { goal: 'miner', look: 'swallow' },
  deep: { goal: 'generalist', look: 'fork' },
  ultima: { goal: 'hunter', look: 'diamond' },
} as const satisfies Record<ColonyId, Colony>

export const COLONY_IDS = Object.keys(COLONIES) as ColonyId[]

export const isColony = (value: unknown): value is ColonyId =>
  typeof value === 'string' && Object.hasOwn(COLONIES, value)
