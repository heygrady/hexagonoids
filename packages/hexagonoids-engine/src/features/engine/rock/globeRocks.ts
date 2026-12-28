import type { RNG } from '@neat-evolution/utils'

import { findRoom } from '../arena/findRoom.js'
import {
  ALONE_MOST_ROCKS,
  GLOBE_SMALL_SHARE,
  ROCK_LARGE_SIZE,
  ROCK_MEDIUM_SIZE,
  ROCK_SMALL_SIZE,
} from '../constants.js'
import type { EngineHooks } from '../hooks.js'
import { dot, randomUnitPoint, type SpatialPoint } from '../maths/points.js'
import type { GameState, RockState } from '../types.js'
import { closenessOn } from '../world.js'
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
const START_ROOM = (20 / 180) * Math.PI

/** `rockAmount` for a world as large as Home. */
function amountOnEarth(game: GameState): number {
  const { endedAt, globeRocks, now, rockGrowth, roundStartedAt } = game
  if (rockGrowth === 0 || roundStartedAt === null) return globeRocks
  if (game.nextRoundAt !== null) return globeRocks
  const minutes = ((endedAt ?? now) - roundStartedAt) / 60_000
  const grown = globeRocks + rockGrowth * minutes
  return Math.max(globeRocks, Math.min(ALONE_MOST_ROCKS, grown))
}

/**
 * Effective surface area for rock counts. Worlds as large as Home or larger scale linearly with `surface`; smaller
 * worlds use a gentler sub-linear curve so Ultima and Pale keep rich rock presence without becoming empty.
 */
export const rockSurface = (surface: number): number =>
  surface >= 1 ? surface : surface ** 0.72

/**
 * How much rock there should be on the globe now, counted in large ones. For a person who is alone it grows from the start of
 * a round to its end, and never beyond `ALONE_MOST_ROCKS`. For the next round it is back at the start, already while that
 * counts down. Large worlds scale linearly with `surface`; smaller worlds use `rockSurface`.
 */
export const rockAmount = (game: GameState): number =>
  amountOnEarth(game) * rockSurface(game.world.surface)

/** Take rocks away, the first ones first and none that somebody looks at. Returns how much rock that was. */
function takeAway(
  game: GameState,
  rocks: readonly RockState[],
  surplus: number,
  isRockOnScreen: EngineHooks['isRockOnScreen']
): number {
  let taken = 0
  for (const rock of rocks) {
    if (taken >= surplus) break
    if (isRockOnScreen?.(rock) === true) continue
    destroyRock(game, rock.id)
    taken += ROCK_WORTH[rock.size]
  }
  return taken
}

/** Fill a new world with rocks of all sizes, all over the globe. */
export function fillGlobe(game: GameState, rng: RNG): void {
  const rocks = game.globeRocks * rockSurface(game.world.surface)
  const startRoom = closenessOn(game.world, START_ROOM)
  const ships = [...game.ships.values()]
  const isFree = (point: SpatialPoint) =>
    ships.every((ship) => dot(ship, point) < startRoom)

  for (let i = 0, sum = 0; sum < rocks; i++) {
    const size = MIX[i % MIX.length] ?? ROCK_LARGE_SIZE
    let point = randomUnitPoint(rng)
    while (!isFree(point)) point = randomUnitPoint(rng)
    spawnRock(game, point, size, rng)
    sum += ROCK_WORTH[size]
  }
}

/**
 * Keep as much rock on the globe as there should be. A large one comes in when so much is missing, off screen and away from the
 * ships.
 *
 * Nobody has rocks of their own here, and none is lost, because a globe has no edges. They drift everywhere, so there are
 * always some, and never a swarm. A place that a ship has cleared stays quiet until others drift in.
 *
 * Only small pieces add up, because learned pilots seldom hit them. When there are too many, the oldest are gone, while
 * nobody looks. Otherwise the world would be full of crumbs. In the same way the newest rocks are gone when a full world has to
 * be as it was at the start.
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

  const amount = rockAmount(game)
  const surplusOfSmall = small - amount * GLOBE_SMALL_SHARE
  if (surplusOfSmall > 0) {
    // The map has the oldest first.
    const pieces = [...game.rocks.values()].filter(
      ({ size }) => size === ROCK_SMALL_SIZE
    )
    all -= takeAway(game, pieces, surplusOfSmall, isRockOnScreen)
  }

  // A new world can start with a little more than it should have.
  const large = ROCK_WORTH[ROCK_LARGE_SIZE]
  if (all > amount + large) {
    const newest = [...game.rocks.values()].toReversed()
    takeAway(game, newest, all - amount, isRockOnScreen)
    return
  }
  for (; all <= amount - large; all++) {
    const point = findRoom(game, rng, { isRockOnScreen })
    spawnRock(game, point, ROCK_LARGE_SIZE, rng)
  }
}
