/**
 * The other bodies of the solar system: where they are in the sky of a world, and the light on them. Nothing happens there.
 *
 * In a game they are so far away that only the way to them counts, and how large they look from there. Both are as on the map. So they
 * keep their places while the camera flies round, and rise and set behind the globe.
 */

import {
  Quaternion,
  Vector3,
  type World,
  type WorldId,
} from '@heygrady/hexagonoids-engine'

import { SPOTLIGHT_HEIGHT } from '../constants'
import { FIELD_OF_VIEW, globeDistance } from '../render/camera'
import { addInstance, type BallInstances } from '../render/instances'
import { colorOfLatitude, lampRange } from '../render/lamps'
import type { Placement } from '../render/mapScene'
import {
  ALL_BODIES,
  type BodyId,
  HALO_RINGS,
  lightedAs,
  placeOf,
  radiusOf,
  SUN_RADIUS,
} from '../worlds/solarSystem'
import { type LightColor, WORLD_LIGHTS } from '../worlds/worldLights'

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

/** How far a body reaches, with all that belongs to it. */
export const reachOf = (id: BodyId): number =>
  id === 'halo' ? Math.max(...HALO_RINGS) : radiusOf(id)

/** The way from a world to the nearest surface of all other bodies. */
function roomAround(id: WorldId): number {
  const here = placeOf(id)
  const others = ALL_BODIES.filter((other) => other !== id)
  return Math.min(
    here.length() - SUN_RADIUS,
    ...others.map(
      (other) => placeOf(other).subtract(here).length() - reachOf(other)
    )
  )
}
const rooms = new Map<WorldId, number>()

/** So many times as far away and as large, all bodies are behind the globe, and look the same. */
export function spreadOf(
  { id, radius }: World,
  cameraDistance: number
): number {
  const room = rooms.get(id) ?? roomAround(id)
  rooms.set(id, room)
  return Math.max(1, (cameraDistance + radius + 1) / room)
}

/** The globe has flat faces. In the middle of one it is lower than this. */
const LOWEST = 0.9

/** A test for what is in the sky of a game: in the picture, and not behind the globe. */
export function createSkyTest(
  { radius }: World,
  /** The camera in the scene, and the way it looks. */
  camera: Vector3,
  ahead: Vector3,
  aspect: number
): (place: Vector3, reach: number) => boolean {
  const corner = Math.atan(Math.tan(FIELD_OF_VIEW / 2) * Math.hypot(1, aspect))
  const distance = camera.length()
  const globe = Math.asin((radius * LOWEST) / distance)
  const angle = (a: Vector3, b: Vector3) =>
    Math.acos(Math.max(-1, Math.min(1, Vector3.Dot(a, b))))
  const down = camera.scale(-1 / distance)
  return (place, reach) => {
    const way = place.subtract(camera)
    const far = way.length()
    if (far <= reach) return true
    way.scaleInPlace(1 / far)
    const half = Math.asin(reach / far)
    return angle(way, ahead) - half < corner && angle(way, down) + half > globe
  }
}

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
  color: LightColor
): void {
  addBall(list, at, camera)
  list.spot.set(color)
}
