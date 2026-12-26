import {
  Quaternion,
  type SpatialPoint,
  Vector3,
} from '@heygrady/hexagonoids-engine'

import { RADIUS } from '../../src/components/hexagonoids/constants'
import { tiltAt, type View } from '../../src/components/hexagonoids/frame/view'
import { FIELD_OF_VIEW } from '../../src/components/hexagonoids/render/camera'

const back = ({ x, y, z, w }: Quaternion) => new Quaternion(-x, -y, -z, w)

/**
 * Where a point of the globe is in the picture: 0 is the middle, 1 the right or the top edge. Undefined behind the
 * horizon.
 */
export function onScreen(
  view: View,
  { x, y, z }: SpatialPoint
): { across: number; upward: number } | undefined {
  const own = new Vector3(x, y, z)
    .applyRotationQuaternion(back(view.rotation))
    .scale(RADIUS)
  if (own.y < RADIUS ** 2 / view.distance) return undefined
  const fromCamera = own
    .subtract(new Vector3(0, view.distance, 0))
    .applyRotationQuaternion(back(tiltAt(view)))
  const slope = Math.tan(FIELD_OF_VIEW / 2) * -fromCamera.y
  return {
    across: -fromCamera.x / (slope * (view.width / view.height)),
    upward: -fromCamera.z / slope,
  }
}

/** Whether a point of the globe is in the picture. */
export function isInPicture(view: View, point: SpatialPoint): boolean {
  const { across = 2, upward = 2 } = onScreen(view, point) ?? {}
  return Math.max(Math.abs(across), Math.abs(upward)) <= 1
}
