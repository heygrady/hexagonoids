import type { RNG } from '@neat-evolution/utils'

import {
  GLOBE_SMALL_SHARE,
  ROCK_LARGE_SIZE,
  ROCK_SMALL_SIZE,
} from '../constants.js'
import type { EngineHooks } from '../hooks.js'
import { randomUnitPoint } from '../maths/points.js'
import { findRoom } from '../overseer/findRoom.js'
import type { GameState, RockState } from '../types.js'
import { destroyRock, spawnRock } from './rockActions.js'
import { ROCK_WORTH } from './rockHelpers.js'

/** As much rock of each size, which is what a world has that has run for a while. */
const MIX: ReadonlyArray<RockState['size']> = [2, 1, 1, 0, 0, 0, 0]

/** Fill a new world with rocks of all sizes, all over the globe. */
export function fillGlobe(game: GameState, rng: RNG): void {
  for (let i = 0, sum = 0; sum < game.globeRocks; i++) {
    const size = MIX[i % MIX.length] ?? ROCK_LARGE_SIZE
    spawnRock(game, randomUnitPoint(rng), size, rng)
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
    const point = findRoom(game, rng, isRockOnScreen, false)
    spawnRock(game, point, ROCK_LARGE_SIZE, rng)
  }
}
