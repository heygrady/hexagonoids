/**
 * Where everything is in the solar system: the worlds that one can play on, and bare bodies that are only there to be seen. The
 * distances are pressed together, much more than the sizes, so that all of it fits on a screen or two. Every planet and moon orbits
 * smoothly and spins around its tilted axis. Brim and Amber also have raised orbits and cast eclipses on their planets.
 *
 * The orbits lie flat, around the sun in the middle, but for those of Brim and Amber. As in the camera's own space, up is y,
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
  /** It goes round once in so many seconds. */
  round: number
  /** It spins once around its tilted axis in so many seconds. */
  spin: number
  /** Keeps the same face toward its parent planet throughout its orbit. */
  tidallyLocked?: boolean
  /** Behind the planet its orbit rises, and before it goes down, by so many degrees. So on the map the planet never hides it. */
  rise?: number
}

/**
 * The time in the solar system, in milliseconds. It runs continuously with the game and on the map, whichever world that is on.
 * It stands still only in a pause. A new game does not set it back, so nothing in the sky ever jumps.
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
  flint: {
    around: 'rust',
    radius: 0.7,
    distance: 7.5,
    angle: 155,
    lean: 40,
    round: 30,
    spin: 30,
  },
  grit: {
    around: 'rust',
    radius: 0.45,
    distance: 10,
    angle: 48,
    lean: -25,
    round: 45,
    spin: 45,
  },
  /** A moon of ice. */
  rime: {
    around: 'magnus',
    radius: 1.7,
    distance: 20,
    angle: 105,
    lean: 10,
    round: 110,
    spin: 110,
    tidallyLocked: true,
  },
  shoal: {
    around: 'deep',
    radius: 1.6,
    distance: 13,
    angle: 128,
    lean: 20,
    round: 65,
    spin: 65,
    tidallyLocked: true,
  },
  /** Nearly as large as Ultima itself. */
  thule: {
    around: 'ultima',
    radius: 1.7,
    distance: 6.5,
    angle: 62,
    lean: 15,
    round: 48,
    spin: 48,
    tidallyLocked: true,
  },
} as const satisfies Record<string, BareBody>

export type BareId = keyof typeof BARE
/** Everything but the sun. */
export type BodyId = WorldId | BareId

export const BARE_BODIES = Object.keys(BARE) as BareId[]

export const isBare = (id: BodyId): id is BareId => Object.hasOwn(BARE, id)

const ORBITS: Record<BodyId, Orbit> = {
  ...BARE,
  cinder: { distance: 19, angle: -44, lean: 0, round: 48, spin: 30 },
  haze: { distance: 31, angle: 38, lean: 3, round: 75, spin: 40 },
  home: { distance: 52, angle: -20, lean: 23, round: 120, spin: 20 },
  pale: {
    around: 'home',
    distance: 10,
    angle: 28,
    lean: 7,
    round: 36,
    spin: 36,
    tidallyLocked: true,
  },
  rust: { distance: 79, angle: 22, lean: 25, round: 180, spin: 22 },
  magnus: { distance: 116, angle: -8, lean: 3, round: 420, spin: 12 },
  brim: {
    around: 'magnus',
    distance: 15,
    angle: 24,
    lean: 0,
    round: 75,
    spin: 75,
    tidallyLocked: true,
    rise: 20,
  },
  halo: { distance: 170, angle: 6, lean: 27, round: 540, spin: 14 },
  amber: {
    around: 'halo',
    distance: 23,
    angle: -24,
    lean: 27,
    round: 105,
    spin: 105,
    tidallyLocked: true,
    rise: 10,
  },
  deep: { distance: 216, angle: -4, lean: 28, round: 660, spin: 16 },
  ultima: { distance: 244, angle: 5, lean: -30, round: 780, spin: 32 },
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

/** Slows orbital and axial rotation to a stately half speed (Home = 4-min year, 40-s day). */
const SOLAR_TIME_SCALE = 0.5

const angleOf = ({ angle, round }: Orbit) =>
  (angle + (360 * clock * SOLAR_TIME_SCALE) / 1000 / round) * RAD

/** The planet that a moon belongs to. */
export const aroundOf = (id: BodyId): WorldId | undefined => ORBITS[id].around

/** Whether a moon orbits on a raised path and throws a shadow on its planet. */
export const goesRound = (id: BodyId): boolean =>
  ORBITS[id].around !== undefined && ORBITS[id].rise !== undefined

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

/** Whether a moon keeps the same face toward its parent planet. */
export const isTidallyLocked = (id: BodyId): boolean =>
  ORBITS[id].tidallyLocked === true

/** Turns a body so that its axis leans and it spins around that leaned axis. */
export const turnOf = (id: BodyId): Quaternion => {
  const { lean, spin, tidallyLocked } = ORBITS[id]
  const tilt = Quaternion.RotationAxis(new Vector3(0, 0, 1), lean * RAD)
  const direction = tidallyLocked ? -1 : 1
  const spinAngle =
    (direction * (2 * Math.PI * clock * SOLAR_TIME_SCALE)) / 1000 / spin
  if (spinAngle === 0) return tilt
  return tilt.multiply(Quaternion.RotationAxis(new Vector3(0, 1, 0), spinAngle))
}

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
