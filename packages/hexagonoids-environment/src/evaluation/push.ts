import {
  headingToAngularVelocity,
  MAX_SPEED,
  type ShipState,
  type World,
} from '@heygrady/hexagonoids-engine'
import type { RNG } from '@neat-evolution/utils'

/** Pilots learn from ships that come in at up to this share of the top speed. */
export const LEARNING_SPEED = 0.5

/** Lets a ship fly off somewhere, up to a share of the top speed. */
export function push(
  ship: ShipState,
  { stretch }: World,
  startSpeed: number,
  rng: RNG
): void {
  ship.yaw = rng.gen() * Math.PI * 2
  ship.angularVelocity = headingToAngularVelocity(
    ship.orientation,
    rng.gen() * Math.PI * 2,
    rng.gen() * startSpeed * MAX_SPEED * stretch
  )
}
