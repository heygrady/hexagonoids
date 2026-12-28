import type { RNG } from '@neat-evolution/utils'

import { SAFE_SPAWN_ROOM, SMALL_WORLD_RADIUS } from '../constants.js'
import type { EngineHooks } from '../hooks.js'
import {
  dot,
  randomPointNear,
  randomUnitPoint,
  type SpatialPoint,
} from '../maths/points.js'
import type { GameState } from '../types.js'
import { closenessOn, perWorld } from '../world.js'
import { isUnseen } from './isUnseen.js'

/** How many places to look at. More of them spread the ships and the rocks more evenly. */
const TRIES = 12

/** Small worlds pack ships and rocks tighter, so they allow more tries when searching for a clean spot. */
const SMALL_WORLD_TRIES = 24

/** A ship needs this much room to the nearest rock, in radians. */
const ROCK_ROOM = (8 / 180) * Math.PI

const rockRoomDot = perWorld((world) => closenessOn(world, ROCK_ROOM))
const safeSpawnRoomDot = perWorld((world) =>
  closenessOn(world, SAFE_SPAWN_ROOM)
)

export interface RoomRules {
  /** Not near a rock, for a ship. */
  clearOfRocks?: boolean
  /** Only places at most `distance` radians from `centre`, on this world. Without it, the whole globe. */
  near?: { centre: SpatialPoint; distance: number } | undefined
  /** Off screen, if there is such a place. */
  isRockOnScreen?: EngineHooks['isRockOnScreen'] | undefined
}

/**
 * A place where something new can come in, keeping safe clearance from ships. On Home and larger worlds it stays as far
 * from the ships as can be; on small worlds it avoids banishing spawns to the antipode. It keeps no distance from an
 * overseer, whom nobody sees: the world would be empty just where the overseer looks.
 */
export function findRoom(
  game: GameState,
  rng: RNG,
  { clearOfRocks = false, near, isRockOnScreen }: RoomRules
): SpatialPoint {
  const ships = [...game.ships.values()].filter(({ playerId }) => {
    const player = game.players.get(playerId)
    return player === undefined || !isUnseen(game, player)
  })
  const rockRoom = rockRoomDot(game.world)
  const safeSpawnRoom = safeSpawnRoomDot(game.world)
  const isSmallWorld = game.world.radius < SMALL_WORLD_RADIUS
  const maxTries = isSmallWorld || clearOfRocks ? SMALL_WORLD_TRIES : TRIES
  let best: SpatialPoint | undefined
  let lowest = Number.POSITIVE_INFINITY
  for (let i = 0; i < maxTries || best === undefined; i++) {
    const point =
      near === undefined
        ? randomUnitPoint(rng)
        : randomPointNear(near.centre, near.distance, rng)
    let badness = isSmallWorld ? 0 : -1
    let tooCloseToShip = false
    for (const ship of ships) {
      const closeness = dot(ship, point)
      if (!isSmallWorld) badness = Math.max(badness, closeness)
      if (closeness > safeSpawnRoom) tooCloseToShip = true
    }
    if (tooCloseToShip) badness += 4
    if (clearOfRocks) {
      for (const rock of game.rocks.values()) {
        if (dot(rock, point) < rockRoom) continue
        badness += 2
        break
      }
    }
    if (isRockOnScreen?.(point) === true) badness += 4
    if (badness >= lowest) continue
    lowest = badness
    best = point
    if (isSmallWorld && lowest === 0) break
  }
  return best
}
