/** The lamps of the scene. The renderer has the real ones, and `mapShaders.ts` those of the other worlds. */

import { RADIUS } from '../constants'
import type { LightColor, WorldLight } from '../worlds/worldLights'

/** What the canvas shows where there is nothing. Most of what one sees there is the page behind it. */
export const SKY = [15 / 255, 23 / 255, 41 / 255, 0.4 / 255] as const

/** The light that comes from below, and the one from above. They are strongest at the poles. */
export const FROM_SOUTH = 2
export const FROM_NORTH = 1.6

/** The lamp over the camera: how wide its cone is, and how much darker it gets towards the edge of that. */
export const LAMP_ANGLE = Math.PI / 3.5
export const LAMP_EXPONENT = 2

/** The ball under the game has this colour in any light, and shines in it as well. */
export const GREY = 0x24 / 255
export const BALL_OPACITY = 0.85

/** A lit cell only takes the light. */
export const CELL_GREY = 0.6

/** The colour of the light over the camera. Make a new one when it changes. */
export interface SpotColor {
  readonly color: LightColor
  readonly intensity: number
}

const BRIGHTEST = 3.7

const mix = (from: LightColor, to: LightColor, share: number) =>
  [
    from[0] + (to[0] - from[0]) * share,
    from[1] + (to[1] - from[1]) * share,
    from[2] + (to[2] - from[2]) * share,
  ] as const

/** The one colour at the north pole, the other at the south pole, and brightest halfway. */
export function colorOfLatitude(
  { north, south, brightness }: WorldLight,
  degrees: number
): SpotColor {
  const share = (degrees + 90) / 180
  return {
    color: mix(south, north, share),
    intensity: BRIGHTEST * brightness * (1 - Math.abs(share - 0.5) * 2),
  }
}

/** How sharp the highlights of a plain material are. */
export const SHINE = 64

/** How far the lamp reaches. So the same light falls on the ground of every world, also when the camera goes further away. */
export const lampRange = (lamp: number, radius: number): number =>
  lamp - radius + 2 * RADIUS

export const SUNLIGHT: LightColor = [1, 0.86, 0.55]
