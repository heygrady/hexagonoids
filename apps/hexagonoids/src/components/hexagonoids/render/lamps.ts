/** The lamps of the scene. The renderer has the real ones, and `mapShaders.ts` those of the other worlds. */

import { type SpatialPoint, Vector3 } from '@heygrady/hexagonoids-engine'
import { RADIUS } from '../constants'

import { clockNow } from '../worlds/solarSystem'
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

const smooth = (from: number, to: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - from) / (to - from)))
  return t * t * (3 - 2 * t)
}

/** The colour of the light over a latitude, from -1 at the south pole to 1 at the north pole. `lightShader.ts` does the same. */
export function hueAt(
  { north, south, rig }: WorldLight,
  latitude: number
): LightColor {
  const { middle = mix(south, north, 0.5), edge = 1, bands } = rig ?? {}
  if (bands === true) return mix(south, north, bandAt(latitude))
  const share = Math.min(1, Math.abs(latitude) * edge)
  return mix(middle, latitude > 0 ? north : south, share)
}

/** Which of its two colours a banded world has at a latitude: 1 is the one of the north. */
export const bandAt = (latitude: number): number =>
  smooth(
    -0.22,
    0.22,
    Math.sin(latitude * 11.5 + 1.4 * Math.sin(latitude * 4.2 + 0.6))
  )

/** The one colour at the north pole, the other at the south pole, and brightest halfway. */
export function colorOfLatitude(light: WorldLight, degrees: number): SpotColor {
  const { north, south, brightness, rig } = light
  const share = (degrees + 90) / 180
  return {
    color:
      rig === undefined
        ? mix(south, north, share)
        : hueAt(light, share * 2 - 1),
    intensity: BRIGHTEST * brightness * (1 - Math.abs(share - 0.5) * 2),
  }
}

/** The way to the northern colour. On some worlds it goes round slowly. */
export function axisOf({ rig }: WorldLight): Vector3 {
  const { lean = 0, round } = rig ?? {}
  if (round === undefined) return Vector3.Up()
  const angle = ((clockNow() / 1000 / round) * 2 + 0.35) * Math.PI
  const off = Math.sin((lean * Math.PI) / 180)
  return new Vector3(
    off * Math.cos(angle),
    Math.sqrt(1 - off * off),
    off * Math.sin(angle)
  )
}

/** Which latitude of the light a point is under, in degrees. On most worlds that is the one of the globe. */
export function latitudeUnder(light: WorldLight, over: SpatialPoint): number {
  const { x, y, z } = axisOf(light)
  const height =
    (over.x * x + over.y * y + over.z * z) / Math.hypot(over.x, over.y, over.z)
  return (Math.asin(Math.max(-1, Math.min(1, height))) * 180) / Math.PI
}

/** The light of the lamp when it hangs over a point. */
export const lampLight = (light: WorldLight, over: SpatialPoint): SpotColor =>
  colorOfLatitude(light, latitudeUnder(light, over))

/** How bright a white thing has to look to be easy to see on ground of the same colour. */
const READABLE = 0.7

/**
 * The same light for ships, rocks, shots and numbers. A deep red or blue is dark to the eye, so it takes a little white. The ground does
 * not get that.
 */
export function forThings({ color, intensity }: SpotColor): SpotColor {
  const looks = (white: number) => {
    const [red, green, blue] = color.map((part) =>
      Math.min(1, (part + (1 - part) * white) * 2.2)
    )
    return 0.21 * (red ?? 0) + 0.72 * (green ?? 0) + 0.07 * (blue ?? 0)
  }
  let white = 0
  while (white < 1 && looks(white) < READABLE) white += 0.01
  return { color: mix(color, [1, 1, 1], white), intensity }
}

/** How sharp the highlights of a plain material are. */
export const SHINE = 64

/** How far the lamp reaches. So the same light falls on the ground of every world, also when the camera goes further away. */
export const lampRange = (lamp: number, radius: number): number =>
  lamp - radius + 2 * RADIUS
