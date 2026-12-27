import type { World } from '@heygrady/hexagonoids-engine'

import { opponentsOn } from '../menu/settings'

/** What it is like on a world of the campaign, by its place in the order. */
export interface Stage {
  /** How much rock there is, counted in large ones on Home. On any world the ground is as full of them as Home would be. */
  readonly rocks: number
  /** How many pilots there are, as on Home. A small world has fewer and a giant has more. */
  readonly pilots: number
}

/**
 * What makes a campaign harder from world to world. The rocks go from Medium to Max. The pilots of all worlds are about as good, so what
 * counts is how many there are. Change it here: nothing else knows about it.
 */
export const STAGES = [
  { rocks: 32, pilots: 6 },
  { rocks: 38, pilots: 7 },
  { rocks: 46, pilots: 8 },
  { rocks: 54, pilots: 9 },
  { rocks: 64, pilots: 10 },
  { rocks: 74, pilots: 11 },
  { rocks: 86, pilots: 12 },
  { rocks: 98, pilots: 13 },
  { rocks: 112, pilots: 14 },
  { rocks: 128, pilots: 16 },
] as const satisfies readonly Stage[]

/** What a game is like on this world, when so many worlds are won already. */
export function stageOf(world: World, won: number) {
  const { rocks, pilots } =
    STAGES[Math.min(won, STAGES.length - 1)] ?? STAGES[0]
  return { rocks, opponents: opponentsOn(world, pilots) }
}
