/**
 * Whether two things touch, from the outlines that are drawn. The engine only compares circles, and asks here
 * before a ship is lost.
 *
 * It draws both outlines on a flat sheet that touches the globe under the ship: from the globe's centre,
 * through each corner, to the sheet. Seen from the centre a straight edge stays straight, so two outlines
 * overlap on the sheet exactly when they overlap on the globe. That is not so on a map of latitude and
 * longitude, which tears a shape that crosses the 180-degree line and pulls it out of shape near a pole. The
 * sheet only shows the ship's half of the globe, which is enough: the engine has checked that the two are close.
 */

import {
  BULLET_RADIUS,
  Quaternion,
  type SpatialPoint,
  Vector3,
} from '@heygrady/hexagonoids-engine'
import { intersection } from 'martinez-polygon-clipping'

import { SHIP_SCALE } from '../constants'
import { SHIP_SHAPES, type ShipLook } from '../ship/shipShapes'
import type { Outline } from '../types'

/** Something with an outline, somewhere on the globe. */
export interface Placed {
  outline: Outline
  /** The size of one unit of the outline. */
  scale: number
  /** Carries it from the top of the globe to where it is. */
  orientation: Quaternion
  /** How it is turned there. A shape points along x. */
  yaw: number
}

/** A ship as it is drawn. */
export const placeShip = (
  { orientation, yaw }: Pick<Placed, 'orientation' | 'yaw'>,
  look: ShipLook
): Placed => ({
  outline: SHIP_SHAPES[look].outline,
  scale: SHIP_SCALE,
  orientation,
  yaw: yaw - Math.PI / 2,
})

/** Closed: the last corner is the first one again. */
type Ring = Array<[x: number, y: number]>

const close = (corners: Outline): Ring => {
  const ring = corners.map(([x, y]): [number, number] => [x, y])
  const [first] = ring
  if (first !== undefined) ring.push(first)
  return ring
}

/** Turns the top of the globe to where a thing is, and the thing with it. */
const rotationOf = ({ orientation, yaw }: Placed): Quaternion =>
  orientation.multiply(Quaternion.RotationYawPitchRoll(yaw, 0, 0))

const inverse = ({ x, y, z, w }: Quaternion): Quaternion =>
  new Quaternion(-x, -y, -z, w)

/**
 * Where points of the globe fall on the sheet of a ship, in the units of the ship's outline. The points are as
 * the ship has them: it stands at the top of the globe and points along x.
 */
const onSheet = (points: Vector3[], ship: Placed, radius: number): Outline =>
  points.map(({ x, y, z }) => {
    const units = radius / (y * ship.scale)
    return [x * units, z * units]
  })

/** `radius` is that of the globe. */
export function isTouching(
  ship: Placed,
  other: Placed,
  radius: number
): boolean {
  const toShip = inverse(rotationOf(ship)).multiply(rotationOf(other))
  const corners = other.outline.map(([x, y]) =>
    new Vector3(
      x * other.scale,
      radius,
      y * other.scale
    ).applyRotationQuaternion(toShip)
  )
  return doOverlap(close(ship.outline), close(onSheet(corners, ship, radius)))
}

/** A bullet is a disc, and six corners are enough for one this small. */
const BULLET_CORNERS = Array.from({ length: 6 }, (_, i) => {
  const angle = (i / 6) * Math.PI * 2
  return [
    Math.cos(angle) * BULLET_RADIUS,
    Math.sin(angle) * BULLET_RADIUS,
  ] as const
})

/** The bullet is a point on a globe with radius 1, and `radius` is that of the real one. */
export function isHit(
  ship: Placed,
  { x, y, z }: SpatialPoint,
  radius: number
): boolean {
  const centre = new Vector3(x, y, z)
    .scaleInPlace(radius)
    .applyRotationQuaternion(inverse(rotationOf(ship)))
  const corners = BULLET_CORNERS.map(
    ([across, along]) =>
      new Vector3(centre.x + across, centre.y, centre.z + along)
  )
  return doOverlap(close(ship.outline), close(onSheet(corners, ship, radius)))
}

function doOverlap(a: Ring, b: Ring): boolean {
  try {
    if ((intersection([a], [b])?.length ?? 0) > 0) return true
  } catch (error) {
    // A fault here must not protect the player without a word.
    console.warn('The crash check failed. The crash counts.', error)
    return true
  }
  // One inside the other has no edges that cross. Then any corner tells.
  return isInside(a[0], b) || isInside(b[0], a)
}

/** Count the edges that a line from the point crosses. */
function isInside(point: Ring[number] | undefined, ring: Ring): boolean {
  if (point === undefined) return false
  const [px, py] = point
  let inside = false
  let [jx, jy] = ring.at(-1) ?? [0, 0]
  for (const [ix, iy] of ring) {
    if (iy > py !== jy > py && px < ((jx - ix) * (py - iy)) / (jy - iy) + ix) {
      inside = !inside
    }
    ;[jx, jy] = [ix, iy]
  }
  return inside
}
