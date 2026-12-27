import type { World } from '@heygrady/hexagonoids-engine'

import { opponentsOn } from '../menu/settings'

/**
 * How much rock there is at each place in a campaign, counted in large ones on Home, from Medium to Max. On any world the ground is as
 * full of them as Home would be.
 */
export const STAGE_ROCKS = [32, 38, 46, 54, 64, 74, 86, 98, 112, 128] as const

const AS_ON_HOME = [6, 7, 8, 9, 10, 11, 12, 13, 14, 16] as const
const ON_ANY_WORLD = [3, 4, 5, 5, 6, 7, 7, 8, 8, 8] as const

type PilotsOn = (world: World, place: number) => number

/** A giant has more pilots than a small world at the same place. So a place can be easier than the one before. */
export const pilotsBySize: PilotsOn = (world, place) =>
  opponentsOn(world, AS_ON_HOME[place] ?? 16)

/** There are never fewer than at the place before, whatever world it is. With up to 8 the smallest worlds are not crowded. */
export const pilotsByPlace: PilotsOn = (_, place) => ON_ANY_WORLD[place] ?? 8

/**
 * What makes a campaign harder from world to world. Pilots count much more than rocks, because they make points together. This line
 * chooses their table, and nothing else knows about it.
 */
const pilotsOn = pilotsByPlace

/** What a game is like on this world, when so many worlds are won already. */
export function stageOf(world: World, won: number) {
  const place = Math.min(won, STAGE_ROCKS.length - 1)
  return {
    rocks: STAGE_ROCKS[place] ?? STAGE_ROCKS[0],
    opponents: pilotsOn(world, place),
  }
}
