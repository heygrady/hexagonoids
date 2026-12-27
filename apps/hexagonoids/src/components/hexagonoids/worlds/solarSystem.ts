/**
 * Where the worlds are on the map. The order and the moons are the real ones. The distances are pressed together, much more than
 * the sizes, so that all of it fits on a screen or two. Nothing moves along its orbit.
 *
 * The orbits lie flat, around the sun in the middle. As in the camera's own space, up is y, right on the screen is -x and
 * further away is -z.
 */

import {
  Quaternion,
  Vector3,
  WORLDS,
  type WorldId,
} from '@heygrady/hexagonoids-engine'

interface Orbit {
  /** What it goes round. Without one it is the sun. */
  around?: WorldId
  distance: number
  /** Where on its orbit it is, in degrees: 0 is at the right of what it goes round, and 90 behind it. */
  angle: number
  /** How far its axis leans to the right, in degrees. These are the real ones, but none of them lies on its side. */
  lean: number
}

export const SUN_RADIUS = 7.5

const ORBITS: Record<WorldId, Orbit> = {
  mercury: { distance: 19, angle: -44, lean: 0 },
  venus: { distance: 31, angle: 38, lean: 3 },
  earth: { distance: 46, angle: -20, lean: 23 },
  moon: { around: 'earth', distance: 10, angle: 28, lean: 7 },
  mars: { distance: 66, angle: 22, lean: 25 },
  jupiter: { distance: 88, angle: -15, lean: 3 },
  io: { around: 'jupiter', distance: 15, angle: 24, lean: 0 },
  saturn: { distance: 118, angle: 13, lean: 27 },
  titan: { around: 'saturn', distance: 23, angle: -24, lean: 27 },
  neptune: { distance: 146, angle: -10, lean: 28 },
  pluto: { distance: 163, angle: 5, lean: -30 },
}

/** From the sun outwards, and each moon after its planet. */
export const WORLD_ORDER: readonly WorldId[] = [
  'mercury',
  'venus',
  'earth',
  'moon',
  'mars',
  'jupiter',
  'io',
  'saturn',
  'titan',
  'neptune',
  'pluto',
]

const RAD = Math.PI / 180

const centreOf = ({ around }: Orbit): Vector3 =>
  around === undefined ? Vector3.Zero() : placeOf(around)

/** Where the middle of a world is. */
export function placeOf(id: WorldId): Vector3 {
  const orbit = ORBITS[id]
  const angle = orbit.angle * RAD
  const out = new Vector3(-Math.cos(angle), 0, -Math.sin(angle))
  return centreOf(orbit).addInPlace(out.scale(orbit.distance))
}

/** Turns a world so that its axis leans. */
export const turnOf = (id: WorldId): Quaternion =>
  Quaternion.RotationAxis(new Vector3(0, 0, 1), ORBITS[id].lean * RAD)

/** A circle on the map. */
export interface Circle {
  centre: Vector3
  radius: number
  /** Where on it the world is, in radians, counted like the angles above. */
  angle: number
}

export const orbitOf = (id: WorldId): Circle => ({
  centre: centreOf(ORBITS[id]),
  radius: ORBITS[id].distance,
  angle: ORBITS[id].angle * RAD,
})

export const isMoon = (id: WorldId): boolean => ORBITS[id].around !== undefined

/**
 * The rings of Saturn, from its middle and in its radii: the edges of the C, the B and the A ring. The gap between the last two is
 * the one that one can see from Earth.
 */
export const SATURN_RINGS = [1.24, 1.53, 1.95, 2.03, 2.27].map(
  (radii) => radii * WORLDS.saturn.radius
)
