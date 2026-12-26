import {
  ROCK_LARGE_RADIUS,
  ROCK_MEDIUM_RADIUS,
  ROCK_SMALL_RADIUS,
  SHIP_RADIUS,
} from '../constants.js'
import { dot, pointAround, type SpatialPoint } from '../maths/points.js'
import { Vector3 } from '../maths/vectors.js'
import type { GameState, RockState } from '../types.js'

const DEGREE = Math.PI / 180

/** The places to try, from the middle outwards: how far away, and how many in a ring. */
const RINGS = [
  [0, 1],
  [3, 6],
  [6, 12],
  [8, 16],
] as const

/** A place with this much room around it is good enough, in radians from edge to edge. */
const ENOUGH_ROOM = 6 * DEGREE

/** How often to look where everything is by then, in milliseconds. */
const LOOK_EVERY = 250

const ROCK_RADII = [ROCK_SMALL_RADIUS, ROCK_MEDIUM_RADIUS, ROCK_LARGE_RADIUS]

type Moving = Pick<RockState, 'x' | 'y' | 'z' | 'angularVelocity'>

/** Where something is after some seconds if nothing gets in its way. */
function placeAfter(thing: Moving, seconds: number): SpatialPoint {
  const { x, y, z, angularVelocity } = thing
  const speed = angularVelocity.length()
  if (speed === 0) return { x, y, z }
  // Everything flies along a great circle. A quarter of the way around it is `ahead`, once divided by the speed.
  const ahead = Vector3.Cross(angularVelocity, new Vector3(x, y, z))
  const near = Math.cos(speed * seconds)
  const far = Math.sin(speed * seconds) / speed
  return {
    x: x * near + ahead.x * far,
    y: y * near + ahead.y * far,
    z: z * near + ahead.z * far,
  }
}

/**
 * A place for a ship near `centre`, with no rock and no other ship around it from now until `milliseconds` from now. It is the
 * nearest one with enough room. If there is none, it is the one with the most.
 */
export function findFreePlace(
  game: GameState,
  centre: SpatialPoint,
  milliseconds: number
): SpatialPoint {
  const { radius: globe, stretch } = game.world
  const things: Array<SpatialPoint & { radius: number }> = []
  for (let time = 0; time <= milliseconds; time += LOOK_EVERY) {
    for (const rock of game.rocks.values()) {
      const radius = (ROCK_RADII[rock.size] ?? ROCK_LARGE_RADIUS) / globe
      const { x, y, z } = placeAfter(rock, time / 1000)
      things.push({ x, y, z, radius })
    }
    for (const ship of game.ships.values()) {
      const { x, y, z } = placeAfter(ship, time / 1000)
      things.push({ x, y, z, radius: SHIP_RADIUS / globe })
    }
  }

  let best = centre
  let most = Number.NEGATIVE_INFINITY
  for (const [distance, count] of RINGS) {
    for (let i = 0; i < count; i++) {
      const bearing = (i / count) * Math.PI * 2
      const place = pointAround(centre, bearing, distance * DEGREE * stretch)
      let room = Number.POSITIVE_INFINITY
      for (const thing of things) {
        const away = Math.acos(Math.min(1, dot(place, thing)))
        room = Math.min(room, away - thing.radius)
      }
      room -= SHIP_RADIUS / globe
      if (room >= ENOUGH_ROOM * stretch) return place
      if (room <= most) continue
      most = room
      best = place
    }
  }
  return best
}
