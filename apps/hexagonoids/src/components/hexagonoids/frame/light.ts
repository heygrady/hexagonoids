/** The light over the camera takes the colour of the latitude that it is over. Each world has its own two colours. */

import { Vector3 } from '@heygrady/hexagonoids-engine'
import { cellToLatLng } from 'h3-js'

import { nudgeAt } from '../render/camera'
import type { SpotColor } from '../render/renderer'
import { type LightColor, type WorldLight } from '../worlds/worldLights'
import { cellAt } from './cells'
import type { View } from './view'

/** The colour changes in steps, from one of these cells to the next. 5882 of them cover the globe. */
const RESOLUTION = 2

const BRIGHTEST = 3.7

/** The way to the lamp when the camera is over the top of the globe. */
const LAMP = new Vector3(0, 1, nudgeAt(1))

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

/** Gives the same object as before while the colour stays the same. The renderer relies on that. */
export function createLight(light: WorldLight): (view: View) => SpotColor {
  let cell = ''
  let color = colorOfLatitude(light, 0)
  return (view) => {
    const lamp = LAMP.applyRotationQuaternion(view.rotation).normalize()
    const under = cellAt(lamp, RESOLUTION)
    if (under !== cell) {
      cell = under
      color = colorOfLatitude(light, cellToLatLng(cell)[0])
    }
    return color
  }
}
