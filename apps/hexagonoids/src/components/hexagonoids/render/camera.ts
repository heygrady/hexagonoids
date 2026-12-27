/** What the renderer's camera and the sums about what is on screen both have to know. */

import type { Quaternion, World } from '@heygrady/hexagonoids-engine'

import { CAMERA_HEIGHT, CAMERA_RADIUS } from '../constants'

/** From the top of the screen to the bottom, in radians. */
export const FIELD_OF_VIEW = 0.8

/** The camera looks straight down. Over Earth it is off the line by this much, so that "up" has a meaning. */
export const NUDGE = 0.001

/** Where the camera is and where it looks. */
export interface CameraPlace {
  /** Carries it from the top of the globe to the point that it hangs over. */
  readonly rotation: Quaternion
  /** How far it is from the middle of the globe. It is more while the player looks from further away. */
  readonly distance: number
  /** Turns it about its own place, away from straight down. */
  readonly tilt: Quaternion
}

/** How far the camera is from the middle of a world, while the player does not look from further away. */
export const normalDistance = ({ radius }: World): number =>
  radius + CAMERA_HEIGHT

/** How far the camera is off the line at a distance, so that it always looks along the same one. */
export const nudgeAt = (distance: number): number =>
  NUDGE * (distance / CAMERA_RADIUS)
