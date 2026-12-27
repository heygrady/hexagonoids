import type { WorldId } from '../worlds/worlds.js'
import { RADIUS } from './constants.js'

/**
 * The globe that a game is on.
 *
 * A ship, a rock and a shot have the same length and the same speed on all of them. The engine counts in angles, and a length
 * goes further round a small globe. So **the angles and turns of `constants.ts` are those of Home**: multiply them by
 * `stretch`, and amounts for the whole globe by `surface`. On Home both are exactly 1.
 */
export interface World {
  /** Which one of the catalogue it is. The engine does not care, and others can go by it. */
  readonly id: WorldId
  /** Of the globe. Home has `RADIUS`. */
  readonly radius: number
  /** So many radians is here what is one radian on Home. */
  readonly stretch: number
  /** How much ground there is, as a share of Home's. */
  readonly surface: number
}

export const createWorld = (id: WorldId, radius: number): World => ({
  id,
  radius,
  stretch: RADIUS / radius,
  surface: (radius / RADIUS) ** 2,
})

export const HOME = createWorld('home', RADIUS)

/** A distance of Home on this world, as an angle. Nothing is further away than the other side of the globe. */
export const angleOn = ({ stretch }: World, angle: number): number =>
  Math.min(Math.PI, angle * stretch)

/** The cosine of a distance of Home on this world. Two places are nearer to each other when their `dot` is greater. */
export const closenessOn = (world: World, angle: number): number =>
  Math.cos(angleOn(world, angle))

/** Numbers that are the same for a whole world, worked out once for each. */
export function perWorld<Numbers extends NonNullable<unknown>>(
  workOut: (world: World) => Numbers
): (world: World) => Numbers {
  const known = new Map<number, Numbers>()
  // Nearly always it is the world of the last call.
  let last: World | undefined
  let numbers: Numbers
  return (world) => {
    if (world !== last) {
      numbers = known.get(world.radius) ?? workOut(world)
      known.set(world.radius, numbers)
      last = world
    }
    return numbers
  }
}
