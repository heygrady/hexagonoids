import { canBeHit } from '../engine/collision/detectCollisions.js'
import {
  RADIUS,
  ROCK_LARGE_RADIUS,
  ROCK_MEDIUM_RADIUS,
  ROCK_RANGE,
  ROCK_SMALL_RADIUS,
  SHIP_RADIUS,
} from '../engine/constants.js'
import { dot } from '../engine/maths/points.js'
import { getShipAxes, type ShipAxes } from '../engine/physics/shipAxes.js'
import type { GameState, RockState, ShipState } from '../engine/types.js'

/**
 * Something that a pilot sees, from the pilot's seat. Distances are angles along the globe, in radians, and
 * speeds are in radians per second. Speeds are relative: a rock that keeps pace with the ship has none.
 */
export interface Sighting {
  id: string
  kind: 'rock' | 'ship'
  ahead: number
  right: number
  speedAhead: number
  speedRight: number
  distance: number
  /** Half of its size. */
  radius: number
}

const ROCK_ANGLES = [
  ROCK_SMALL_RADIUS / RADIUS,
  ROCK_MEDIUM_RADIUS / RADIUS,
  ROCK_LARGE_RADIUS / RADIUS,
] as const

export const SHIP_ANGLE = SHIP_RADIUS / RADIUS

/** A rock further away than this is left out. It could not get here in the time that a pilot thinks ahead. */
const ROCK_SIGHT_DOT = Math.cos(ROCK_RANGE * 2)

function look(
  ship: ShipState,
  axes: ShipAxes,
  other: ShipState | RockState,
  kind: Sighting['kind'],
  radius: number
): Sighting {
  const { forwardX, forwardY, forwardZ, rightX, rightY, rightZ } = axes
  const ahead = other.x * forwardX + other.y * forwardY + other.z * forwardZ
  const right = other.x * rightX + other.y * rightY + other.z * rightZ
  const up = other.x * ship.x + other.y * ship.y + other.z * ship.z
  const side = Math.hypot(ahead, right)
  const distance = Math.atan2(side, up)
  // Flat to round: the direction stays, and the length becomes the way along the globe.
  const stretch = side > 1e-9 ? distance / side : 1

  // The difference of their turns moves the other one past the ship.
  const a = other.angularVelocity
  const b = ship.angularVelocity
  const wx = a.x - b.x
  const wy = a.y - b.y
  const wz = a.z - b.z
  const vx = wy * other.z - wz * other.y
  const vy = wz * other.x - wx * other.z
  const vz = wx * other.y - wy * other.x

  return {
    id: other.id,
    kind,
    ahead: ahead * stretch,
    right: right * stretch,
    speedAhead: vx * forwardX + vy * forwardY + vz * forwardZ,
    speedRight: vx * rightX + vy * rightY + vz * rightZ,
    distance,
    radius,
  }
}

/**
 * The rocks on this side of the globe and all other ships, as a ship's pilot sees them. A ship that has just come back is left out: it
 * blinks, and nothing can hit it yet.
 */
export function lookAround(state: GameState, ship: ShipState): Sighting[] {
  const axes = getShipAxes(ship)
  const sightings: Sighting[] = []
  for (const rock of state.rocks.values()) {
    if (dot(rock, ship) < ROCK_SIGHT_DOT) continue
    sightings.push(look(ship, axes, rock, 'rock', ROCK_ANGLES[rock.size]))
  }
  for (const other of state.ships.values()) {
    if (other === ship || other.id === ship.id) continue
    if (canBeHit(state, other)) {
      sightings.push(look(ship, axes, other, 'ship', SHIP_ANGLE))
    }
  }
  return sightings
}
