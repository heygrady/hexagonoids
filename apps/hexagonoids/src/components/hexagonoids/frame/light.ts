/** The light over the camera takes the colour of the latitude that it is over. */

import { Vector3 } from '@heygrady/hexagonoids-engine'
import { cellToLatLng } from 'h3-js'

import { CAMERA_RADIUS, SPOTLIGHT_HEIGHT } from '../constants'
import { NUDGE } from '../render/camera'
import type { SpotColor } from '../render/renderer'
import { cellAt } from './cells'
import type { View } from './view'

/** The colour changes in steps, from one of these cells to the next. 5882 of them cover the globe. */
const RESOLUTION = 2

const BRIGHTEST = 3.7

/** Where the lamp hangs when the camera is over the top of the globe. */
const LAMP = new Vector3(0, CAMERA_RADIUS + SPOTLIGHT_HEIGHT, NUDGE)

/** Teal at the north pole, magenta at the south pole, and brightest halfway. */
export function colorOfLatitude(degrees: number): SpotColor {
  const north = (degrees + 90) / 180
  return {
    color: [1 - north, north, 1],
    intensity: BRIGHTEST * (1 - Math.abs(north - 0.5) * 2),
  }
}

/** Gives the same object as before while the colour stays the same. The renderer relies on that. */
export function createLight(): (view: View) => SpotColor {
  let cell = ''
  let color = colorOfLatitude(0)
  return (view) => {
    const lamp = LAMP.applyRotationQuaternion(view.rotation).normalize()
    const under = cellAt(lamp, RESOLUTION)
    if (under !== cell) {
      cell = under
      color = colorOfLatitude(cellToLatLng(cell)[0])
    }
    return color
  }
}
