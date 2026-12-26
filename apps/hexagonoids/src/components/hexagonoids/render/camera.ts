/** What the renderer's camera and the sums about what is on screen both have to know. */

import { CAMERA_RADIUS } from '../constants'
import type { Rotation } from './instances'

/** From the top of the screen to the bottom, in radians. */
export const FIELD_OF_VIEW = 0.8

/** The camera looks straight down. It is off the line by this much, so that "up" has a meaning. */
export const NUDGE = 0.001

/** Where the camera is. It looks at the middle of the globe. */
export interface CameraPlace {
  /** Carries it from the top of the globe to the point that it hangs over. */
  readonly rotation: Rotation
  /** How far it is from the middle of the globe: `CAMERA_RADIUS`, or more while the player looks from further away. */
  readonly distance: number
}

/** How far the camera is off the line at a distance, so that it always looks along the same one. */
export const nudgeAt = (distance: number): number =>
  NUDGE * (distance / CAMERA_RADIUS)
