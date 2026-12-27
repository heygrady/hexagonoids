/** What hangs right under the camera and moves with it: the score, and all other points and words. */

import {
  Quaternion,
  type SpatialPoint,
  Vector3,
} from '@heygrady/hexagonoids-engine'

import { type CameraPlace, FIELD_OF_VIEW, nudgeAt } from '../render/camera'

export const BELOW_CAMERA = 1.5

/** From the middle of the screen to its top. All places and sizes of the hud are in these units. */
export const HALF_SCREEN = BELOW_CAMERA * Math.tan(FIELD_OF_VIEW / 2)

/** How large the player's score is. */
export const SCORE_SIZE = 0.1

export interface Hud {
  /** Turns a thing just like the camera. */
  turned: Quaternion
  /** Where the middle of the screen is, before that turn. Right on the screen is -x, and up is -z. */
  middle: Vector3
  /** What the camera hangs over, unless that is the middle of the scene. */
  focus?: SpatialPoint
}

export function hudAt({ rotation, distance, tilt, focus }: CameraPlace): Hud {
  // Where the camera is, for something that is turned just like it.
  const back = new Quaternion(-tilt.x, -tilt.y, -tilt.z, tilt.w)
  const middle = new Vector3(
    0,
    distance,
    nudgeAt(distance)
  ).applyRotationQuaternion(back)
  middle.y -= BELOW_CAMERA
  return {
    turned: rotation.multiply(tilt),
    middle,
    ...(focus !== undefined && { focus }),
  }
}
