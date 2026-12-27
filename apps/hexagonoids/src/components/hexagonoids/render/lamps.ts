/** The lamps of the scene, and what their light makes of the globe. The renderer has the real ones. */

import { type Quaternion, Vector3 } from '@heygrady/hexagonoids-engine'

import { RADIUS } from '../constants'
import type { LightColor, WorldLight } from '../worlds/worldLights'
import type { Shape } from './shapes'

/** The light that comes from below, and the one from above. They are strongest at the poles. */
export const FROM_SOUTH = 2
export const FROM_NORTH = 1.6

/** The lamp over the camera: how wide its cone is, and how much darker it gets towards the edge of that. */
export const LAMP_ANGLE = Math.PI / 3.5
export const LAMP_EXPONENT = 2

/** The ball under the game has this colour in any light, and shines in it as well. */
export const GREY = 0x24 / 255
export const BALL_OPACITY = 0.85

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
const SHINE = 64

/** How far the lamp reaches. So the same light falls on the ground of every world, also when the camera goes further away. */
export const lampRange = (lamp: number, radius: number): number =>
  lamp - radius + 2 * RADIUS

/**
 * The colour of each corner of a ball, in the light that it would have as the ground of the game. The map shows many worlds at a
 * time, and the lamps can only shine on one. When the camera goes to another one, that gets the real light, and nobody
 * should see the difference.
 */
export function ballInItsLight(
  { positions, normals }: Shape,
  radius: number,
  light: WorldLight,
  {
    spot,
    eye,
    lamp,
  }: {
    spot: SpotColor
    /** Where the camera and the lamp are, from the middle of the ball. */
    eye: Vector3
    lamp: Vector3
  }
): Float32Array {
  const above = lamp.normalizeToNew()
  const range = lampRange(lamp.length(), radius)
  const narrowest = Math.cos(LAMP_ANGLE / 2)

  const colors = new Float32Array((positions.length / 3) * 4)
  const at = (list: Float32Array, i: number) =>
    new Vector3(list[i * 3], list[i * 3 + 1], list[i * 3 + 2])
  for (let i = 0; i < positions.length / 3; i++) {
    const point = at(positions, i)
    const normal = at(normals, i)
    const toEye = eye.subtract(point).normalize()
    const diffuse = [0, 0, 0]
    const specular = [0, 0, 0]
    const shine = (from: Vector3, color: LightColor, intensity: number) => {
      const half = toEye.clone().addInPlace(from).normalize()
      const lit = Math.max(0, Vector3.Dot(normal, from)) * intensity
      const glint = Math.max(0, Vector3.Dot(normal, half)) ** SHINE * intensity
      for (const [j, part] of color.entries()) {
        diffuse[j] = (diffuse[j] ?? 0) + part * lit
        specular[j] = (specular[j] ?? 0) + part * glint
      }
    }
    shine(new Vector3(0, -1, 0), light.south, FROM_SOUTH * light.brightness)
    shine(new Vector3(0, 1, 0), light.north, FROM_NORTH * light.brightness)
    const toLamp = lamp.subtract(point)
    const reach = Math.max(0, 1 - toLamp.length() / range)
    toLamp.normalize()
    const inCone = Vector3.Dot(toLamp, above)
    if (inCone >= narrowest) {
      const falls = reach * inCone ** LAMP_EXPONENT
      shine(toLamp, spot.color, spot.intensity * falls)
    }
    for (let j = 0; j < 3; j++) {
      const flat = Math.min(1, (diffuse[j] ?? 0) * GREY + GREY)
      colors[i * 4 + j] = Math.min(1, flat + (specular[j] ?? 0) * GREY)
    }
    colors[i * 4 + 3] = BALL_OPACITY
  }
  return colors
}

export const SUNLIGHT: LightColor = [1, 0.86, 0.55]

/** The sun shines by itself. Its faces are a little darker the more they turn away. */
export function sunColors(
  { positions, normals }: Shape,
  [red, green, blue]: LightColor,
  rotation: Quaternion
): Float32Array {
  const above = Vector3.Up().applyRotationQuaternion(rotation)
  const colors = new Float32Array((positions.length / 3) * 4)
  for (let i = 0; i < positions.length / 3; i++) {
    const facing =
      above.x * (normals[i * 3] ?? 0) +
      above.y * (normals[i * 3 + 1] ?? 0) +
      above.z * (normals[i * 3 + 2] ?? 0)
    const glow = 0.45 + 0.55 * Math.max(0, facing)
    colors.set([red * glow, green * glow, blue * glow, 1], i * 4)
  }
  return colors
}
