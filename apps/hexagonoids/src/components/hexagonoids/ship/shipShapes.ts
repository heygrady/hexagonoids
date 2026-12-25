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
  /** A kite with a line across it, about as large as the player's ship. */
  opponent: {
    outline: polygon([54, 0], [-6, 32], [-36, 0], [-6, -32]),
    holes: [
      polygon([37, 0], [-2, 20.8], [-2, -20.8]),
      polygon([-10, 16.1], [-25, 0], [-10, -16.1]),
    ],
    pieces: [
      polygon([54, 0], [-6, 32], [-2, 20.8], [37, 0]),
      polygon([54, 0], [-6, -32], [-2, -20.8], [37, 0]),
      polygon(
        [-6, 32],
        [-36, 0],
        [-6, -32],
        [-10, -16.1],
        [-25, 0],
        [-10, 16.1]
      ),
      polygon([-10, 16.1], [-10, -16.1], [-2, -20.8], [-2, 20.8]),
    ],
    flameShift: -8,
  },
}
