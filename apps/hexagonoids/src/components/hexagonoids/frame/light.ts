/** The light over the camera takes the colour of the latitude that it is over. Each world has its own two colours. */

import { type SpatialPoint, Vector3 } from '@heygrady/hexagonoids-engine'
import { cellToLatLng } from 'h3-js'

import { nudgeAt } from '../render/camera'
import { colorOfLatitude, type SpotColor } from '../render/lamps'
import type { WorldLight } from '../worlds/worldLights'
import { cellAt } from './cells'
import type { View } from './view'

/** The colour changes in steps, from one of these cells to the next. 5882 of them cover the globe. */
const RESOLUTION = 2

/** The way to the lamp when the camera is over the top of the globe. */
const LAMP = new Vector3(0, 1, nudgeAt(1))

/** Where the lamp is over the globe in a game. It hangs over the camera. */
export const lampOver = ({ rotation }: Pick<View, 'rotation'>): Vector3 =>
  LAMP.applyRotationQuaternion(rotation).normalize()

/** Takes where the lamp is over the globe. Gives the same object as before while the colour stays the same. The renderer relies on that. */
export function createLight(
  light: WorldLight
): (lamp: SpatialPoint) => SpotColor {
  let cell = ''
  let color = colorOfLatitude(light, 0)
  return (lamp) => {
    const under = cellAt(lamp, RESOLUTION)
    if (under !== cell) {
      cell = under
      color = colorOfLatitude(light, cellToLatLng(cell)[0])
    }
    return color
  }
}
