/** A place on the globe, as a point one unit from its middle. */
export interface SpatialPoint {
  x: number
  y: number
  z: number
}

/** The cosine of the angle between two places. The closer they are, the greater it is, up to 1. */
export const dot = (a: SpatialPoint, b: SpatialPoint): number =>
  a.x * b.x + a.y * b.y + a.z * b.z
