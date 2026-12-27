import type { RNG } from '@neat-evolution/utils'

/** A place on the globe, as a point one unit from its middle. */
export interface SpatialPoint {
  x: number
  y: number
  z: number
}

/** The cosine of the angle between two places. The closer they are, the greater it is, up to 1. */
export const dot = (a: SpatialPoint, b: SpatialPoint): number =>
  a.x * b.x + a.y * b.y + a.z * b.z

/** Any place on the globe, all with the same chance. */
export function randomUnitPoint(rng: RNG): SpatialPoint {
  const y = rng.gen() * 2 - 1
  const theta = rng.gen() * Math.PI * 2
  const radial = Math.sqrt(Math.max(0, 1 - y * y))
  return {
    x: radial * Math.cos(theta),
    y,
    z: radial * Math.sin(theta),
  }
}

/** The point at a distance (radians) from a centre, in a direction (radians, from an arbitrary zero). */
export function pointAround(
  centre: SpatialPoint,
  bearing: number,
  distance: number
): SpatialPoint {
  const { x, y, z } = centre
  // Two directions along the ground, at a right angle to each other.
  const nearPole = Math.abs(y) > 0.95
  let ax = nearPole ? 0 : z
  let ay = nearPole ? -z : 0
  let az = nearPole ? y : -x
  const length = Math.hypot(ax, ay, az)
  ax /= length
  ay /= length
  az /= length
  const bx = y * az - z * ay
  const by = z * ax - x * az
  const bz = x * ay - y * ax

  const ahead = Math.cos(distance)
  const alongA = Math.sin(distance) * Math.cos(bearing)
  const alongB = Math.sin(distance) * Math.sin(bearing)
  return {
    x: x * ahead + ax * alongA + bx * alongB,
    y: y * ahead + ay * alongA + by * alongB,
    z: z * ahead + az * alongA + bz * alongB,
  }
}

/** Any place at most so far from another one, in radians, all with the same chance. */
export function randomPointNear(
  centre: SpatialPoint,
  distance: number,
  rng: RNG
): SpatialPoint {
  const closeness = 1 - rng.gen() * (1 - Math.cos(distance))
  return pointAround(centre, rng.gen() * Math.PI * 2, Math.acos(closeness))
}
