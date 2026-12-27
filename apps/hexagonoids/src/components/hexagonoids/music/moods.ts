import {
  closenessOn,
  type GameState,
  perWorld,
  type SpatialPoint,
  type WorldId,
} from '@heygrady/hexagonoids-engine'

/** What the music can feel, each from 0 to 1. */
export interface Moods {
  /** How busy it is. */
  readonly energy: number
  /** How bright it sounds. */
  readonly brightness: number
  /** How large the room is. */
  readonly space: number
}

type Air = Omit<Moods, 'energy'>

/** Of each world, as its light and its size are. */
const AIRS: Record<WorldId, Air> = {
  /** Cold, dark, and nothing is near. */
  ultima: { brightness: 0.35, space: 1 },
  pale: { brightness: 0.55, space: 0.8 },
  /** The red one, in the shadow of a giant. */
  brim: { brightness: 0.3, space: 0.45 },
  /** Next to the sun. */
  cinder: { brightness: 0.85, space: 0.3 },
  amber: { brightness: 0.45, space: 0.75 },
  rust: { brightness: 0.55, space: 0.4 },
  haze: { brightness: 0.6, space: 0.65 },
  home: { brightness: 0.6, space: 0.5 },
  /** Under water. */
  deep: { brightness: 0.35, space: 0.85 },
  halo: { brightness: 0.75, space: 0.8 },
  magnus: { brightness: 0.65, space: 0.9 },
}

/** Energy in the menus, on the map and behind a result. */
const CALM = 0.25
/** In a game with nothing around, */
const ALONE = 0.4
/** and with everything around. */
const WILD = 1
/** With so much around, it is about two thirds of the way from one to the other. */
const CROWD = 7
/** A ship is worth so many rocks. */
const SHIP = 2

/** What is nearer than 24 degrees of Home is near. The screen ends between 17 and 29 degrees away. */
const nearOn = perWorld((world) => closenessOn(world, (24 * Math.PI) / 180))

/** How much is going on around a place. The ship right there is the player's, and does not count. */
function crowdAround(state: GameState, place: SpatialPoint): number {
  const near = nearOn(state.world)
  const isNear = ({ x, y, z }: SpatialPoint) =>
    x * place.x + y * place.y + z * place.z > near
  let rocks = 0
  for (const rock of state.rocks.values()) if (isNear(rock)) rocks++
  let ships = 0
  for (const ship of state.ships.values()) if (isNear(ship)) ships++
  return rocks + SHIP * Math.max(0, ships - 1)
}

/** Where the music should go. `place` is where the camera is, or undefined while nobody plays. */
export function aimMoods(
  state: GameState,
  place: SpatialPoint | undefined
): Moods {
  const air = AIRS[state.world.id]
  if (place === undefined) return { ...air, energy: CALM }
  const wildness = 1 - Math.exp(-crowdAround(state, place) / CROWD)
  return { ...air, energy: ALONE + (WILD - ALONE) * wildness }
}

/** Seconds in which most of a change is done. It gets busy sooner than calm. */
const RISE = 6
const FALL = 14
/** The way from one world to another. */
const TRAVEL = 8

const approach = (from: number, to: number, seconds: number, time: number) =>
  to + (from - to) * Math.exp(-seconds / time)

/** The moods some seconds later, on their way to others. They never jump. */
export function moveMoods(from: Moods, to: Moods, seconds: number): Moods {
  return {
    energy: approach(
      from.energy,
      to.energy,
      seconds,
      to.energy > from.energy ? RISE : FALL
    ),
    brightness: approach(from.brightness, to.brightness, seconds, TRAVEL),
    space: approach(from.space, to.space, seconds, TRAVEL),
  }
}
