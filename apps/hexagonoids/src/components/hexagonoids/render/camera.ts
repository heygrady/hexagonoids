/** What the renderer's camera and the sums about what is on screen both have to know. */

import {
  Quaternion,
  type SpatialPoint,
  Vector3,
  type World,
} from '@heygrady/hexagonoids-engine'

import { CAMERA_HEIGHT, CAMERA_RADIUS } from '../constants'

/** From the top of the screen to the bottom, in radians. */
export const FIELD_OF_VIEW = 0.8

/** The camera looks straight down. Over Home it is off the line by this much, so that "up" has a meaning. */
export const NUDGE = 0.001

/** Where the camera is and where it looks. */
export interface CameraPlace {
  /** Carries it from the top of the globe to the point that it hangs over. */
  readonly rotation: Quaternion
  /** How far it is from the middle of the globe. It is more while the player looks from further away. */
  readonly distance: number
  /** Turns it about its own place, away from straight down. */
  readonly tilt: Quaternion
  /** What it hangs over, on the map of the worlds. Else it is the middle of the globe, which is that of the scene. */
  readonly focus?: SpatialPoint
}

/** How far the camera is from the middle of a world, while the player does not look from further away. */
export const normalDistance = ({ radius }: World): number =>
  radius + CAMERA_HEIGHT

/** How far the camera is off the line at a distance, so that it always looks along the same one. */
export const nudgeAt = (distance: number): number =>
  NUDGE * (distance / CAMERA_RADIUS)

/** The globe takes this share of the screen, from top to bottom or from side to side. */
const GLOBE_SHARE = 0.96

/** From here one sees all that there is to see of a globe. `aspect` is the width of the screen, divided by its height. */
export function globeDistance(
  { radius }: Pick<World, 'radius'>,
  aspect: number
): number {
  const slope = Math.tan(FIELD_OF_VIEW / 2) * Math.min(1, aspect)
  return radius / Math.sin(Math.atan(slope * GLOBE_SHARE))
}

/** On the map the camera looks down on the orbits from so many degrees above them. */
const ABOVE_ORBITS = 34

/** Turns the camera from over the top to there, in the space of the map. */
export const MAP_ROTATION = Quaternion.RotationAxis(
  new Vector3(1, 0, 0),
  ((90 - ABOVE_ORBITS) * Math.PI) / 180
)

/**
 * From where the lamp shines on a world of the map, from the middle of that and in the space of the map. It is on the side of the sun,
 * but not so far round that one sees much of the night.
 */
export const mapLampOver = (place: Vector3): Vector3 =>
  lampBetween(Vector3.Up().applyRotationQuaternion(MAP_ROTATION), place)

/**
 * Between the camera and the sun, for a body at a place that is counted from the sun. It is halfway if `sun` is 1, and nearer to the
 * camera if that is less.
 */
export const lampBetween = (
  toCamera: Vector3,
  place: Vector3,
  sun = 1
): Vector3 => toCamera.subtract(place.scale(sun / place.length())).normalize()

/** On the map the lamp over a world is so many times as bright. */
export const MAP_BRIGHTNESS = 2.4

/** How far the camera is there from the world that it goes to. It comes nearer to a small one. */
export const mapDistance = ({ radius }: Pick<World, 'radius'>): number =>
  94 + 3.2 * radius
