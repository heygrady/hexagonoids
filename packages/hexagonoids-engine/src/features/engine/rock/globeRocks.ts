import type { RNG } from '@neat-evolution/utils'

import { findRoom } from '../arena/findRoom.js'
import {
  GLOBE_SMALL_SHARE,
  ROCK_LARGE_SIZE,
  ROCK_MEDIUM_SIZE,
  ROCK_SMALL_SIZE,
} from '../constants.js'
import type { EngineHooks } from '../hooks.js'
import { dot, randomUnitPoint, type SpatialPoint } from '../maths/points.js'
import type { GameState, RockState } from '../types.js'
import { destroyRock, spawnRock } from './rockActions.js'

/** What a small, a medium and a large rock count for, in large ones. */
const ROCK_WORTH = {
  [ROCK_SMALL_SIZE]: 0.25,
  [ROCK_MEDIUM_SIZE]: 0.5,
  [ROCK_LARGE_SIZE]: 1,
} as const

/** As much rock of each size, which is what a world has that has run for a while. */
const MIX: ReadonlyArray<RockState['size']> = [2, 1, 1, 0, 0, 0, 0]

/** A world starts with no rock this near to a ship, in radians. So hardly any is on the screen, and nobody crashes at once. */
const START_ROOM_DOT = Math.cos((20 / 180) * Math.PI)

/** Fill a new world with rocks of all sizes, all over the globe. */
export function fillGlobe(game: GameState, rng: RNG): void {
  const ships = [...game.ships.values()]
  const isFree = (point: SpatialPoint) =>
    ships.every((ship) => dot(ship, point) < START_ROOM_DOT)

  for (let i = 0, sum = 0; sum < game.globeRocks; i++) {
    const size = MIX[i % MIX.length] ?? ROCK_LARGE_SIZE
    let point = randomUnitPoint(rng)
    while (!isFree(point)) point = randomUnitPoint(rng)
    spawnRock(game, point, size, rng)
    sum += ROCK_WORTH[size]
  }
}

/**
 * Keep the same amount of rock on the globe. A large one comes in when so much is gone, off screen and away from the ships.
 *
 * Nobody has rocks of their own here, and none is lost, because a globe has no edges. They drift everywhere, so there are
 * always some, and never a swarm. A place that a ship has cleared stays quiet until others drift in.
 *
 * Only small pieces add up, because learned pilots seldom hit them. When there are too many, the oldest are gone, while
 * nobody looks. Otherwise the world would be full of crumbs.
 */
export function supplyGlobe(
  game: GameState,
  rng: RNG,
  isRockOnScreen?: EngineHooks['isRockOnScreen']
): void {
  let all = 0
  let small = 0
  for (const { size } of game.rocks.values()) {
    all += ROCK_WORTH[size]
    if (size === ROCK_SMALL_SIZE) small += ROCK_WORTH[size]
  }

  const mostSmall = game.globeRocks * GLOBE_SMALL_SHARE
  if (small > mostSmall) {
    // The map has the oldest first.
    for (const rock of game.rocks.values()) {
      if (small <= mostSmall) break
      if (rock.size !== ROCK_SMALL_SIZE || isRockOnScreen?.(rock)) continue
      destroyRock(game, rock.id)
      small -= ROCK_WORTH[rock.size]
      all -= ROCK_WORTH[rock.size]
    }
  }

  for (; all <= game.globeRocks - ROCK_WORTH[ROCK_LARGE_SIZE]; all++) {
    const point = findRoom(game, rng, { isRockOnScreen })
    spawnRock(game, point, ROCK_LARGE_SIZE, rng)
  }
}
