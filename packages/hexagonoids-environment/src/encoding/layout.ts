/** The directions around a ship: each is 45 degrees wide. They start behind it and go clockwise. */
export const DIRECTION_COUNT = 8

/** Where each kind of number starts in what an agent sees. `docs/encoding.md` says what they mean. */
export const INPUTS = {
  /** The ship's own speed: to the right, and ahead. */
  speed: 0,
  /** How close the nearest rock is, for each direction. */
  rocks: 2,
  /** How close the nearest other ship is, for each direction. */
  ships: 2 + DIRECTION_COUNT,
  /** How soon something hits the ship, for each direction. */
  danger: 2 + 2 * DIRECTION_COUNT,
  /** Where to aim at rocks: how far to turn, and whether a shot would hit. */
  rockSight: 2 + 3 * DIRECTION_COUNT,
  /** The same for ships. */
  shipSight: 4 + 3 * DIRECTION_COUNT,
  /** Remaining burst reserve for the player's gun (0 to 1). */
  burst: 6 + 3 * DIRECTION_COUNT,
} as const

export const INPUT_COUNT = 7 + 3 * DIRECTION_COUNT

/** Thrust, fire, left and right. */
export const OUTPUT_COUNT = 4
