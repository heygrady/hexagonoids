import {
  BULLET_LIFETIME,
  BULLET_SPEED,
  type BulletState,
  RADIUS,
  type RockState,
  SHIP_RADIUS,
  type ShipAxes,
  type ShipState,
} from '@heygrady/hexagonoids-engine'

import { DIRECTION_COUNT } from './layout.js'

/** The size of a ship in radians of Home. */
export const SHIP_ANGLE = SHIP_RADIUS / RADIUS

/** A crash that is further away than this many seconds is no danger yet. */
const DANGER_SECONDS = 3
/** Room to leave around the ship: 1.5 degrees. */
const DANGER_MARGIN = Math.PI / 120
/** A shot that misses by this much, 4 degrees, is not on target at all. */
const AIM_WIDTH = Math.PI / 45
const BULLET_SECONDS = BULLET_LIFETIME / 1000

const clamp = (value: number, low: number, high: number): number =>
  Math.min(Math.max(value, low), high)

/** Where a thing is on the flat sheet under the ship, and how it moves there. All lengths are in radii of Home. */
export interface Sighting {
  /** To the right of the ship. */
  right: number
  /** Ahead of the ship. */
  ahead: number
  /** Speeds per second, as seen from the ship. */
  speedRight: number
  speedAhead: number
  /** The size of the thing. */
  radius: number
}

export const createSighting = (): Sighting => ({
  right: 0,
  ahead: 0,
  speedRight: 0,
  speedAhead: 0,
  radius: 0,
})

/**
 * Drop a thing straight down onto the sheet under the ship.
 *
 * An angular velocity is the axis that a thing turns around, not the way it moves. The way it moves is that axis
 * crossed with its place on the globe. The ship's own turn comes off first, so a thing that flies along with the
 * ship stands still.
 */
export function sight(
  thing: Pick<
    RockState | BulletState | ShipState,
    'x' | 'y' | 'z' | 'angularVelocity'
  >,
  radius: number,
  ship: ShipState,
  axes: ShipAxes,
  /** From a length on this world to one on Home: 1 divided by the `stretch` of the world. */
  scale: number,
  out: Sighting
): Sighting {
  const { x, y, z, angularVelocity } = thing
  const { forwardX, forwardY, forwardZ, rightX, rightY, rightZ } = axes
  out.radius = radius
  out.right = (x * rightX + y * rightY + z * rightZ) * scale
  out.ahead = (x * forwardX + y * forwardY + z * forwardZ) * scale

  const wx = angularVelocity.x - ship.angularVelocity.x
  const wy = angularVelocity.y - ship.angularVelocity.y
  const wz = angularVelocity.z - ship.angularVelocity.z
  const vx = wy * z - wz * y
  const vy = wz * x - wx * z
  const vz = wx * y - wy * x
  out.speedRight = (vx * rightX + vy * rightY + vz * rightZ) * scale
  out.speedAhead = (vx * forwardX + vy * forwardY + vz * forwardZ) * scale
  return out
}

export const distanceTo = ({ right, ahead }: Sighting): number =>
  Math.sqrt(right * right + ahead * ahead)

/** Which of the directions around the ship a thing is in. */
export function directionOf({ right, ahead }: Sighting): number {
  const halfTurns = Math.atan2(right, ahead) / Math.PI
  return Math.floor(((halfTurns + 1) / 2) * DIRECTION_COUNT) % DIRECTION_COUNT
}

/**
 * How soon a thing hits the ship if both fly on as they do: 0 is never, or in more than `DANGER_SECONDS`, and 1 is
 * now. A thing that passes close by counts too, but less.
 */
export function dangerOf(thing: Sighting): number {
  const { right, ahead, speedRight, speedAhead, radius } = thing
  const speed2 = speedRight * speedRight + speedAhead * speedAhead
  const closing = -(right * speedRight + ahead * speedAhead)
  if (closing <= 0 || speed2 === 0) return 0
  const reach = radius + SHIP_ANGLE + DANGER_MARGIN
  const distance2 = right * right + ahead * ahead
  // How far away it passes, and when it gets there or touches the ship.
  const passes2 = Math.max(0, distance2 - (closing * closing) / speed2)
  const early = Math.sqrt(Math.max(0, reach * reach - passes2) / speed2)
  const seconds = Math.max(0, closing / speed2 - early)
  const near = clamp(2 - Math.sqrt(passes2) / reach, 0, 1)
  return Math.max(0, 1 - seconds / DANGER_SECONDS) * near
}

/** What a pilot has to know to hit something that flies on as it does. */
export interface Aim {
  /** How far to turn, in half turns: 0 is ahead, 0.5 right, -0.5 left. */
  turn: number
  /** 1 when a shot fired now hits, falling to 0 when it misses by `AIM_WIDTH` or is too far away. */
  onTarget: number
}

/**
 * A bullet takes the ship's speed along, so on the sheet it always flies straight ahead at the same speed. A pilot
 * that `aimsOff` thinks that it has to turn by so many radians more.
 */
export function aimAt(thing: Sighting, aimsOff = 0): Aim {
  const { right, ahead, speedRight, speedAhead, radius } = thing
  const distance2 = right * right + ahead * ahead
  // When bullet and thing meet. Guard against unreachable or negative intercepts.
  const a =
    BULLET_SPEED * BULLET_SPEED -
    speedRight * speedRight -
    speedAhead * speedAhead
  const b = right * speedRight + ahead * speedAhead
  const disc = b * b + a * distance2
  const seconds = a > 1e-9 && disc >= 0 ? (b + Math.sqrt(disc)) / a : Number.NaN
  if (!Number.isFinite(seconds) || seconds < 0 || seconds > BULLET_SECONDS) {
    return {
      turn: (Math.atan2(right, ahead) + aimsOff) / Math.PI,
      onTarget: 0,
    }
  }
  const angle =
    Math.atan2(right + speedRight * seconds, ahead + speedAhead * seconds) +
    aimsOff
  const misses = Math.abs(angle) - Math.atan2(radius, Math.sqrt(distance2))
  return {
    turn: angle / Math.PI,
    onTarget: clamp(1 - misses / AIM_WIDTH, 0, 1),
  }
}
