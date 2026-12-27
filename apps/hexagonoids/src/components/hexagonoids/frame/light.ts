/** The light over the camera takes the colour of the latitude that it is over. It is the light on ships, rocks, shots and numbers. */

import { type SpatialPoint, Vector3 } from '@heygrady/hexagonoids-engine'
import { cellToLatLng } from 'h3-js'

import { nudgeAt } from '../render/camera'
import {
  colorOfLatitude,
  forThings,
  lampLight,
  latitudeUnder,
  type SpotColor,
} from '../render/lamps'
import type { WorldLight } from '../worlds/worldLights'
import { cellAt } from './cells'
import type { View } from './view'

/** The colour changes in steps, from one of these cells to the next. 5882 of them cover the globe. */
const RESOLUTION = 2
/** On a world with a rig, in steps of so many degrees. */
const STEP = 2

/** The way to the lamp when the camera is over the top of the globe. */
const LAMP = new Vector3(0, 1, nudgeAt(1))

/** Where the lamp is over the globe in a game. It hangs over the camera. */
export const lampOver = ({ rotation }: Pick<View, 'rotation'>): Vector3 =>
  LAMP.applyRotationQuaternion(rotation).normalize()

/** Takes where the lamp is over the globe. Gives the same object as before while the colour stays the same. The renderer relies on that. */
export function createLight(
  light: WorldLight
): (lamp: SpatialPoint) => SpotColor {
  let place: string | number = ''
  let color = colorOfLatitude(light, 0)
  const isPlain = light.rig === undefined
  return (lamp) => {
    // On some worlds the colours drift, also while the camera stands still. So there it goes by them, and not by the ground.
    const under = isPlain
      ? cellAt(lamp, RESOLUTION)
      : Math.round(latitudeUnder(light, lamp) / STEP)
    if (under === place) return color
    place = under
    color =
      typeof under === 'string'
        ? colorOfLatitude(light, cellToLatLng(under)[0])
        : forThings(lampLight(light, lamp))
    return color
  }
}
