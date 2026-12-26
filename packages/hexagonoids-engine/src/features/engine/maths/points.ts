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
