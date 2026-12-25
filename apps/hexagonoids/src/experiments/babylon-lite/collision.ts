/**
 * EXPERIMENT, to be removed. Whether the outlines of a ship and a rock touch. It works from
 * engine state and does not need a mesh. This is the test that the game had when the experiment was
 * made: wrong near the poles and near longitude 180. Do not copy it.
 */

import { intersection } from 'martinez-polygon-clipping'

import { RADIUS, SHIP_SCALE } from '../../components/hexagonoids/constants'
import {
  addInstance,
  createInstances,
  type Rotation,
} from '../../components/hexagonoids/render/instances'
import type { Outline } from '../../components/hexagonoids/render/outlines'
import { SHIP } from '../../components/hexagonoids/render/outlines'

type Ring = Array<[lat: number, lng: number]>

const DEG = 180 / Math.PI
const scratch = createInstances(1)

function place(
  outline: Outline,
  q: Rotation,
  yaw: number,
  scale: number
): Ring {
  scratch.count = 0
  addInstance(scratch, q, 0, RADIUS, 0, yaw, scale)
  const m = scratch.matrices as unknown as number[]
  const at = (i: number) => m[i] ?? 0
  const ring = outline.map(([x, z]): [number, number] => {
    const px = x * at(0) + z * at(8) + at(12)
    const py = x * at(1) + z * at(9) + at(13)
    const pz = x * at(2) + z * at(10) + at(14)
    const length = Math.hypot(px, py, pz)
    return [Math.asin(py / length) * DEG, Math.atan2(pz, px) * DEG]
  })
  const first = ring[0]
  if (first !== undefined) ring.push(first)
  return ring
}

function contains(ring: Ring, [px, py]: [number, number]): boolean {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ix, iy] = ring[i] ?? [0, 0]
    const [jx, jy] = ring[j] ?? [0, 0]
    if (iy > py !== jy > py && px < ((jx - ix) * (py - iy)) / (jy - iy) + ix) {
      inside = !inside
    }
  }
  return inside
}

export function outlinesTouch(
  ship: { orientation: Rotation; yaw: number },
  rock: { orientation: Rotation },
  rockOutline: Outline,
  rockScale: number
): boolean {
  const a = place(SHIP, ship.orientation, ship.yaw - Math.PI / 2, SHIP_SCALE)
  const b = place(rockOutline, rock.orientation, Math.PI, rockScale)
  const hit = intersection([a], [b])
  if (hit !== null && hit.length > 0) return true
  const [firstA, firstB] = [a[0], b[0]]
  return (
    (firstA !== undefined && contains(b, firstA)) ||
    (firstB !== undefined && contains(a, firstB))
  )
}
