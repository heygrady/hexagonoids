/**
 * The other bodies of the solar system: where they are in the sky of a world, and the light on them. Nothing happens there.
 *
 * In a game they are so far away that only the way to them counts, and how large they look from there. Both are as on the map. So they
 * keep their places while the camera flies round, and rise and set behind the globe.
 */

import {
  Quaternion,
  type SpatialPoint,
  Vector3,
  type World,
  type WorldId,
} from '@heygrady/hexagonoids-engine'

import { SPOTLIGHT_HEIGHT } from '../constants'
import { FIELD_OF_VIEW, globeDistance } from '../render/camera'
import { addInstance, type BallInstances } from '../render/instances'
import { axisOf, hueAt, lampLight, lampRange } from '../render/lamps'
import type { Placement } from '../render/mapScene'
import {
  ALL_BODIES,
  aroundOf,
  type BodyId,
  goesRound,
  HALO_RINGS,
  isBare,
  lightedAs,
  placeOf,
  radiusOf,
  SUN_RADIUS,
  turnOf,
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

/** In the sky everything looks this much smaller than from its distance on the map, as if it were further away. */
export const SKY_SIZE = 0.6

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

/** So many times as far away and as large, all bodies are behind the globe, and look the same. */
export function spreadOf(
  { id, radius }: World,
  cameraDistance: number
): number {
  const room = roomAround(id)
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

const numbers = ({ x, y, z }: SpatialPoint) => [x, y, z] as const

function addBall(
  list: BallInstances,
  { place, turn, scale }: BodyPlace,
  camera: Vector3
) {
  const back = inverse(turn)
  const { x, y, z } = place.applyRotationQuaternion(back)
  addInstance(list, turn, x, y, z, 0, scale)
  return camera
    .subtract(place)
    .applyRotationQuaternion(back)
    .scaleInPlace(1 / scale)
}

/** What is left of the sun's light on a moon, when its planet is before the sun. It goes by what one sees in the sky. */
function sunLeft(id: BodyId, toSun: Vector3, toPlanet: Vector3): number {
  const planet = aroundOf(id)
  if (planet === undefined) return 1
  const half = (radius: number, way: Vector3) =>
    Math.asin((radius * SKY_SIZE) / way.length())
  const sun = half(SUN_RADIUS, toSun)
  const shade = half(radiusOf(planet), toPlanet)
  const dot = Vector3.Dot(toSun, toPlanet) / toSun.length() / toPlanet.length()
  const off = Math.acos(Math.max(-1, Math.min(1, dot)))
  return Math.max(0, Math.min(1, (off - (shade - sun)) / (2 * sun)))
}

/** The light on a body whose lamp is at a place. All places are in its own space. */
export function rigOf(
  id: BodyId,
  eye: SpatialPoint,
  lamp: Vector3,
  strength: { lamp: number; poles: number }
): BallInstances['rig'] {
  const light = WORLD_LIGHTS[lightedAs(id)]
  const { rig = {}, brightness } = light
  const { color, intensity } = lampLight(light, lamp)
  const power = intensity * strength.lamp * (rig.lamp ?? 1)
  const { north, south } = light
  const { middle = hueAt({ ...light, rig: {} }, 0) } = rig
  const back = inverse(turnOf(id))
  const wayTo = (place: Vector3) =>
    place.subtract(placeOf(id)).applyRotationQuaternion(back)
  const toSun = wayTo(Vector3.Zero())
  const sunWay = toSun.normalizeToNew()
  const planet = aroundOf(id)
  const toPlanet = planet === undefined ? Vector3.Up() : wayTo(placeOf(planet))
  const glow = (which: 'north' | 'south') =>
    planet === undefined || isBare(id)
      ? [0, 0, 0]
      : WORLD_LIGHTS[planet][which].map((part) => part * (rig.glow ?? 0))
  const moon = ALL_BODIES.find(
    (each) => aroundOf(each) === id && goesRound(each)
  )
  const { eclipse = 1 } = rig
  return {
    eye: numbers(eye),
    lamp: numbers(lamp),
    spot: color.map((part) => part * power),
    power,
    range: lampRange(lamp.length(), radiusOf(id)),
    strength: strength.poles * brightness * (rig.lamp ?? 1),
    axis: numbers(axisOf(light)),
    north,
    south,
    middle,
    edge: rig.edge ?? 1,
    // A bare moon has the colours of its planet, and no bands of its own.
    bands: rig.bands === true && !isBare(id) ? 1 : 0,
    glimmer: (rig.glimmer ?? 0) * strength.poles,
    local: light.rig === undefined ? 0 : 1,
    sunWay: numbers(sunWay),
    sunlight: rig.sun ?? [0, 0, 0],
    glowWay: numbers(toPlanet.normalizeToNew()),
    glowNorth: glow('north'),
    glowSouth: glow('south'),
    light: eclipse + (1 - eclipse) * sunLeft(id, toSun, toPlanet),
    rings: id === 'halo' ? 1 : 0,
    moon:
      moon === undefined
        ? [0, 0, 0, 0]
        : [...numbers(wayTo(placeOf(moon))), radiusOf(moon)],
  }
}

/** The light on the ground of the world that has the lamps, if its own light is not that of Home. The lamp and the camera are in the scene. */
export function lightGround(
  list: BallInstances,
  id: WorldId,
  { place, turn }: Placement,
  camera: Vector3,
  /** Where the lamp is, from the middle of the world, and how strong it is. */
  lamp: Vector3,
  strength: number
): void {
  if (WORLD_LIGHTS[id].rig === undefined) return
  const back = inverse(turn)
  const eye = camera.subtract(place).applyRotationQuaternion(back)
  const over = lamp.applyRotationQuaternion(back)
  list.count = 1
  list.rig = rigOf(id, eye, over, { lamp: strength, poles: 1 })
}

/** Add a body, in the light that it would have as the world of a game. */
export function addBody(
  list: BallInstances,
  id: BodyId,
  at: BodyPlace,
  camera: Vector3,
  { over, lamp, poles }: BodyLight
): void {
  const eye = addBall(list, at, camera)
  const place = over
    .applyRotationQuaternion(inverse(at.turn))
    .scaleInPlace(globeDistance({ radius: radiusOf(id) }, 1) + SPOTLIGHT_HEIGHT)
  list.rig = rigOf(id, eye, place, { lamp, poles })
}

/** The sun shines by itself. `up` is the way to the top of the screen. */
export function addSun(
  list: BallInstances,
  at: BodyPlace,
  camera: Vector3,
  up: Vector3,
  color: LightColor
): void {
  const eye = addBall(list, at, camera)
  const top = up.applyRotationQuaternion(inverse(at.turn))
  list.rig = { eye: numbers(eye), up: numbers(top), spot: color }
}
