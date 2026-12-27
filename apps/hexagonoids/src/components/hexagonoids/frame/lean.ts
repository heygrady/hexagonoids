/**
 * The camera leans towards the edge of the screen that the ship flies at, so that the player sees further ahead. It stays
 * where it is and only looks less straight down.
 *
 * Here is how far it can lean, and how it moves there. `leanAhead` in `view.ts` says when.
 */

import { Quaternion, Vector3 } from '@heygrady/hexagonoids-engine'

import { FIELD_OF_VIEW } from '../render/camera'

/**
 * How far the camera leans at most. At 0 it always looks straight down. At 1 the edge of the screen gets as far as the
 * horizon.
 */
export const LEAN_STRENGTH = 0.5

/** How far the camera leans to the right and to the top of the screen, from -1 to 1, and how fast that changes. */
export interface Lean {
  readonly across: number
  readonly upward: number
  /** Per second. */
  readonly acrossSpeed: number
  readonly upwardSpeed: number
}

export const NO_LEAN: Lean = {
  across: 0,
  upward: 0,
  acrossSpeed: 0,
  upwardSpeed: 0,
}

/** The lean goes to its goal like a weight on a spring that never swings past it. A higher number is a stiffer spring. */
const STIFFNESS = 2.5

/** The fastest that the lean changes, per second. */
const MOST_PER_SECOND = 0.8

const clamp = (value: number, most: number) =>
  Math.max(-most, Math.min(most, value))

function spring(
  from: number,
  speed: number,
  goal: number,
  seconds: number
): [to: number, speed: number] {
  const left = from - goal
  const fade = Math.exp(-STIFFNESS * seconds)
  const push = speed + STIFFNESS * left
  const to = goal + (left + push * seconds) * fade
  const next = (speed - STIFFNESS * push * seconds) * fade
  return [
    from + clamp(to - from, MOST_PER_SECOND * seconds),
    clamp(next, MOST_PER_SECOND),
  ]
}

/** The lean after some time, on its way to a goal. Both parts of the goal go from -1 to 1. */
export function moveLean(
  lean: Lean,
  goal: Pick<Lean, 'across' | 'upward'>,
  milliseconds: number
): Lean {
  const seconds = milliseconds / 1000
  const [across, acrossSpeed] = spring(
    lean.across,
    lean.acrossSpeed,
    goal.across,
    seconds
  )
  const [upward, upwardSpeed] = spring(
    lean.upward,
    lean.upwardSpeed,
    goal.upward,
    seconds
  )
  return { across, upward, acrossSpeed, upwardSpeed }
}

/**
 * The turn that a lean gives the camera, about its own place.
 *
 * The sides of a wide window show nearly the horizon as it is, so there the camera leans less than up and down. From far
 * away, where the horizon is on the screen, it does not lean at all.
 */
export function tiltOf(
  { across, upward }: Lean,
  /** The angle between straight down and the edge of the globe, as the camera sees it. */
  horizon: number,
  /** The width of the window, divided by its height. */
  aspect: number
): Quaternion {
  const most = (halfOfScreen: number) =>
    LEAN_STRENGTH * Math.max(0, horizon - halfOfScreen)
  const half = FIELD_OF_VIEW / 2
  // Up on the screen is -z, and right is -x.
  const x = upward * most(half)
  const z = -across * most(Math.atan(Math.tan(half) * aspect))
  const angle = Math.hypot(x, z)
  if (angle === 0) return Quaternion.Identity()
  return Quaternion.RotationAxis(new Vector3(x / angle, 0, z / angle), angle)
}
