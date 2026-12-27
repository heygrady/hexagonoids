/** The other bodies of the solar system, and the light on them. Nothing happens there. */

import { Quaternion, type Vector3 } from '@heygrady/hexagonoids-engine'

import { SPOTLIGHT_HEIGHT } from '../constants'
import { globeDistance } from '../render/camera'
import { addInstance, type BallInstances } from '../render/instances'
import { colorOfLatitude, lampRange, SUNLIGHT } from '../render/lamps'
import type { Placement } from '../render/mapScene'
import { type BodyId, lightedAs, radiusOf } from '../worlds/solarSystem'
import { WORLD_LIGHTS } from '../worlds/worldLights'

/** Where a body is in the scene, and how large it is there. */
export interface BodyPlace extends Placement {
  /** 1 is its real size. */
  readonly scale: number
}

export interface BodyLight {
  /** The way from its middle to the lamp, in the scene. */
  readonly over: Vector3
  /** How strong the lamp is, and the light at the poles. 1 is as in the game. */
  readonly lamp: number
  readonly poles: number
}

export const inverse = ({ x, y, z, w }: Quaternion): Quaternion =>
  new Quaternion(-x, -y, -z, w)

const DEGREES = 180 / Math.PI

function addBall(
  list: BallInstances,
  { place, turn, scale }: BodyPlace,
  camera: Vector3
) {
  const back = inverse(turn)
  const { x, y, z } = place.applyRotationQuaternion(back)
  addInstance(list, turn, x, y, z, 0, scale)
  const eye = camera
    .subtract(place)
    .applyRotationQuaternion(back)
    .scaleInPlace(1 / scale)
  list.eye.set([eye.x, eye.y, eye.z])
}

/** Add a body, in the light that it would have as the world of a game. */
export function addBody(
  list: BallInstances,
  id: BodyId,
  at: BodyPlace,
  camera: Vector3,
  { over, lamp, poles }: BodyLight
): void {
  addBall(list, at, camera)
  const radius = radiusOf(id)
  const { x, y, z } = over
    .applyRotationQuaternion(inverse(at.turn))
    .scaleInPlace(globeDistance({ radius }, 1) + SPOTLIGHT_HEIGHT)
  const far = Math.hypot(x, y, z)
  const { color, intensity } = colorOfLatitude(
    WORLD_LIGHTS[lightedAs(id)],
    Math.asin(y / far) * DEGREES
  )
  const [red, green, blue] = color
  const strength = intensity * lamp
  list.lamp.set([x, y, z])
  list.spot.set([red * strength, green * strength, blue * strength])
  list.range = lampRange(far, radius)
  list.strength = poles * WORLD_LIGHTS[lightedAs(id)].brightness
}

/** The sun shines by itself. */
export function addSun(
  list: BallInstances,
  at: BodyPlace,
  camera: Vector3,
  brightness: number
): void {
  addBall(list, at, camera)
  const [red, green, blue] = SUNLIGHT
  list.spot.set([red * brightness, green * brightness, blue * brightness])
}
