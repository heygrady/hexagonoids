/**
 * Where everything is in the solar system: the worlds that one can play on, and bare bodies that are only there to be seen. The
 * distances are pressed together, much more than the sizes, so that all of it fits on a screen or two. Two moons go round their
 * planets, so slowly that one only sees it when they pass the sun. Everything else stands still.
 *
 * The orbits lie flat, around the sun in the middle, but for those of the two moons that move. As in the camera's own space, up is y,
 * right on the screen is -x and further away is -z.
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
  /** It goes round once in so many seconds. Without this it stands still. */
  round?: number
  /** Behind the planet its orbit rises, and before it goes down, by so many degrees. So on the map the planet never hides it. */
  rise?: number
}

/**
 * The time in the solar system, in milliseconds. It goes on with the game, whichever world that is on. It stands still in a pause and
 * while one looks at another world on the map. A new game does not set it back, so nothing in the sky ever jumps.
 */
let clock = 0
/** For tests and pictures. */
export const setClock = (time: number) => {
  clock = time
}
export const passTime = (milliseconds: number) => {
  clock += milliseconds
}
export const clockNow = () => clock

export const SUN_RADIUS = 7.5

interface BareBody extends Orbit {
  around: WorldId
  radius: number
}

/** Nobody lives there, and one cannot go there. They are in the light of the world that they belong to. */
const BARE = {
  /** Two small rocks. */
  flint: { around: 'rust', radius: 0.7, distance: 7.5, angle: 155, lean: 40 },
  grit: { around: 'rust', radius: 0.45, distance: 10, angle: 48, lean: -25 },
  /** A moon of ice. */
  rime: { around: 'magnus', radius: 1.7, distance: 20, angle: 105, lean: 10 },
  shoal: { around: 'deep', radius: 1.6, distance: 13, angle: 128, lean: 20 },
  /** Nearly as large as Ultima itself. */
  thule: { around: 'ultima', radius: 1.7, distance: 6.5, angle: 62, lean: 15 },
} as const satisfies Record<string, BareBody>

export type BareId = keyof typeof BARE
/** Everything but the sun. */
export type BodyId = WorldId | BareId

export const BARE_BODIES = Object.keys(BARE) as BareId[]

export const isBare = (id: BodyId): id is BareId => Object.hasOwn(BARE, id)

const ORBITS: Record<BodyId, Orbit> = {
  ...BARE,
  cinder: { distance: 19, angle: -44, lean: 0 },
  haze: { distance: 31, angle: 38, lean: 3 },
  home: { distance: 46, angle: -20, lean: 23 },
  pale: { around: 'home', distance: 10, angle: 28, lean: 7 },
  rust: { distance: 66, angle: 22, lean: 25 },
  magnus: { distance: 88, angle: -8, lean: 3 },
  brim: {
    around: 'magnus',
    distance: 15,
    angle: 24,
    lean: 0,
    round: 300,
    rise: 25,
  },
  halo: { distance: 118, angle: 13, lean: 27 },
  amber: {
    around: 'halo',
    distance: 23,
    angle: -24,
    lean: 27,
    round: 400,
    rise: 10,
  },
  deep: { distance: 146, angle: -10, lean: 28 },
  ultima: { distance: 163, angle: 5, lean: -30 },
}

/** The worlds from the sun outwards, and each moon after its planet. */
export const WORLD_ORDER: readonly WorldId[] = [
  'cinder',
  'haze',
  'home',
  'pale',
  'rust',
  'magnus',
  'brim',
  'halo',
  'amber',
  'deep',
  'ultima',
]

export const ALL_BODIES: readonly BodyId[] = [...WORLD_ORDER, ...BARE_BODIES]

const RAD = Math.PI / 180

const angleOf = ({ angle, round }: Orbit) =>
  (angle + (round === undefined ? 0 : (360 * clock) / 1000 / round)) * RAD

/** The planet that a moon belongs to. */
export const aroundOf = (id: BodyId): WorldId | undefined => ORBITS[id].around

/** Whether a moon moves. Those throw a shadow on their planet. That of a moon that stands still would never go away. */
export const goesRound = (id: BodyId): boolean => ORBITS[id].round !== undefined

const slantOf = ({ rise = 0 }: Orbit): Quaternion =>
  Quaternion.RotationAxis(new Vector3(1, 0, 0), rise * RAD)

const centreOf = ({ around }: Orbit): Vector3 =>
  around === undefined ? Vector3.Zero() : placeOf(around)

export const radiusOf = (id: BodyId): number =>
  isBare(id) ? BARE[id].radius : WORLDS[id].radius

/** Where the middle of a body is. */
export function placeOf(id: BodyId): Vector3 {
  const orbit = ORBITS[id]
  const angle = angleOf(orbit)
  const out = new Vector3(-Math.cos(angle), 0, -Math.sin(angle))
    .applyRotationQuaternion(slantOf(orbit))
    .scaleInPlace(orbit.distance)
  return centreOf(orbit).addInPlace(out)
}

/** Turns a body so that its axis leans. */
export const turnOf = (id: BodyId): Quaternion =>
  Quaternion.RotationAxis(new Vector3(0, 0, 1), ORBITS[id].lean * RAD)

/** A circle on the map. */
export interface Circle {
  centre: Vector3
  radius: number
  /** Where on it the body is, in radians, counted like the angles above. */
  angle: number
  /** Turns a flat circle to where this one is. */
  turn: Quaternion
}

export const orbitOf = (id: BodyId): Circle => ({
  centre: centreOf(ORBITS[id]),
  radius: ORBITS[id].distance,
  angle: angleOf(ORBITS[id]),
  turn: slantOf(ORBITS[id]),
})

/** The world whose light a body has: its own, or that of the one that it goes round. */
export const lightedAs = (id: BodyId): WorldId =>
  isBare(id) ? BARE[id].around : id

/**
 * The rings of Halo, from its middle and in its radii: the edges of three bands, with a gap between the last two.
 * They are those of Saturn.
 */
export const HALO_RINGS = [1.24, 1.53, 1.95, 2.03, 2.27].map(
  (radii) => radii * WORLDS.halo.radius
)
