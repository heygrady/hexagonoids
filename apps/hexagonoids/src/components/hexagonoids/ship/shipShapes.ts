import { Vector2 } from '@babylonjs/core/Maths/math.vector'

/** Who flies a ship. It decides what the ship looks like. */
export type ShipLook = 'player' | 'opponent'

export interface ShipShape {
  /** The outer edge. The nose points along x. Hits count when something overlaps it. */
  outline: Vector2[]
  /** What is cut out, so that only the lines are left. */
  holes: Vector2[][]
  /** What the ship breaks into. */
  pieces: Vector2[][]
  /** How far the flame moves forward to meet the stern. */
  flameShift: number
}

const polygon = (...points: Array<[x: number, y: number]>): Vector2[] =>
  points.map(([x, y]) => new Vector2(x, y))

export const SHIP_SHAPES: Record<ShipLook, ShipShape> = {
  /** An arrowhead with a notch in the stern. */
  player: {
    outline: polygon([-40, 32], [56, 0], [-40, -32], [-24, -16], [-24, 16]),
    holes: [polygon([-16, 14], [32, 0], [-16, -14])],
    pieces: [
      polygon(
        [-40, -32],
        [18, -12],
        [18, -4],
        [-16, -14],
        [-16, -4],
        [-24, -6],
        [-24, -16]
      ),
      polygon([-24, -6], [-16, -4], [-16, 24], [-40, 32], [-24, 16]),
      polygon([-16, 24], [56, 0], [18, -12], [18, -4], [32, 0], [-16, 14]),
    ],
    flameShift: 0,
  },
  /**
   * A triangle, shorter than the player's ship. Its stern is flat, so that it never looks like a flame.
   */
  opponent: {
    outline: polygon([42, 0], [-20, 32], [-20, -32]),
    holes: [polygon([24.6, 0], [-12, 18.9], [-12, -18.9])],
    pieces: [
      polygon([42, 0], [-20, 32], [-12, 18.9], [24.6, 0]),
      polygon([42, 0], [-20, -32], [-12, -18.9], [24.6, 0]),
      polygon([-20, 32], [-20, -32], [-12, -18.9], [-12, 18.9]),
    ],
    flameShift: 4,
  },
}
