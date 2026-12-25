import { Frustum } from '@babylonjs/core/Maths/math.frustum'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Scene } from '@babylonjs/core/scene'
import {
  type EngineHooks,
  ROCK_LARGE_RADIUS,
} from '@heygrady/hexagonoids-engine'

import { RADIUS } from '../constants'

/**
 * Room around the point, in the globe's units: the rock itself, and half as much again. The rock is first
 * drawn one frame later, and by then it and the camera have moved a little.
 */
const ROOM = ROCK_LARGE_RADIUS * 1.5

/** The engine's `isRockOnScreen` hook: whether the camera would see any of a large rock at a point. */
export function createIsRockOnScreen(
  scene: Scene
): NonNullable<EngineHooks['isRockOnScreen']> {
  return ({ x, y, z }) => {
    const camera = scene.activeCamera
    if (camera == null) return false
    // The camera may have moved since the last frame.
    camera.parent?.computeWorldMatrix(true)
    camera.getViewMatrix(true)

    // Behind the horizon?
    const eye = camera.globalPosition
    const distance = eye.length()
    const angleFromEye = Math.acos(
      Math.max(-1, Math.min(1, (x * eye.x + y * eye.y + z * eye.z) / distance))
    )
    if (angleFromEye > Math.acos(RADIUS / distance) + ROOM / RADIUS)
      return false

    // Past an edge of the screen?
    const place = new Vector3(x, y, z).scaleInPlace(RADIUS)
    const edges = Frustum.GetPlanes(camera.getTransformationMatrix())
    return edges.every((edge) => edge.dotCoordinate(place) > -ROOM)
  }
}
