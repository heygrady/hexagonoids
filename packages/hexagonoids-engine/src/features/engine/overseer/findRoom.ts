import type { RNG } from '@neat-evolution/utils'

import type { EngineHooks } from '../hooks.js'
import { dot, randomUnitPoint, type SpatialPoint } from '../maths/points.js'
import type { GameState } from '../types.js'

/** How many places to look at. More of them spread the ships and the rocks more evenly. */
const TRIES = 12

/** A ship needs this much room to the nearest rock, in radians. */
const ROCK_ROOM_DOT = Math.cos((8 / 180) * Math.PI)

/**
 * A place somewhere on the globe where something new can come in: off screen if there is such a place, and then as far from
 * the ships as can be. `clearOfRocks` is for a ship, which should not start next to a rock.
 */
export function findRoom(
  game: GameState,
  rng: RNG,
  isRockOnScreen: EngineHooks['isRockOnScreen'],
  clearOfRocks: boolean
): SpatialPoint {
  let best = randomUnitPoint(rng)
  let lowest = Number.POSITIVE_INFINITY
  for (let i = 0; i < TRIES; i++) {
    const point = i === 0 ? best : randomUnitPoint(rng)
    let badness = -1
    for (const ship of game.ships.values()) {
      badness = Math.max(badness, dot(ship, point))
    }
    if (clearOfRocks) {
      for (const rock of game.rocks.values()) {
        if (dot(rock, point) < ROCK_ROOM_DOT) continue
        badness += 2
        break
      }
    }
    if (isRockOnScreen?.(point) === true) badness += 4
    if (badness >= lowest) continue
    lowest = badness
    best = point
  }
  return best
}
