import type { Outline } from '../types'

export interface ShipShape {
  /** The outer edge. The nose points along x. Hits count when something overlaps it. */
  outline: Outline
  /** What is cut out, so that only the lines are left. */
  holes: Outline[]
  /** What the ship breaks into. */
  pieces: Outline[]
  /** How far the flame moves forward to meet the stern. */
  flameShift: number
}

type Corner = Outline[number]

/** Both halves of a ring, from the half with y >= 0. */
const mirrored = (half: Corner[]): Corner[] => [
  ...half,
  ...half
    .filter(([, y]) => y !== 0)
    .map(([x, y]): Corner => [x, -y])
    .toReversed(),
]

/** How thick the lines are. */
export const SHIP_LINE = 8

/** The ring moved inwards by the thickness of a line. */
const inset = (ring: Corner[]): Corner[] => {
  const cornerAt = (i: number): Corner =>
    ring[(i + ring.length) % ring.length] ?? [0, 0]
  /** A point on the moved edge, and the direction of the edge. */
  const edgeAt = (i: number) => {
    const [x, y] = cornerAt(i)
    const [nextX, nextY] = cornerAt(i + 1)
    const length = Math.hypot(nextX - x, nextY - y)
    const dx = (nextX - x) / length
    const dy = (nextY - y) / length
    return { x: x - dy * SHIP_LINE, y: y + dx * SHIP_LINE, dx, dy }
  }
  return ring.map((_, i) => {
    const a = edgeAt(i - 1)
    const b = edgeAt(i)
    const along =
      ((b.x - a.x) * b.dy - (b.y - a.y) * b.dx) / (a.dx * b.dy - a.dy * b.dx)
    return [a.x + a.dx * along, a.y + a.dy * along]
  })
}

/**
 * A ship from the corners of its left half, from the nose to the stern.
 *
 * What makes a ship look right in flight: a compact hull, a front that differs from its back, and no line in front of
 * a pointed stern, which looks like a flame. A ship with three equal points looks like a propeller, and one much
 * wider than long seems to fly sideways.
 */
const shipFrom = (half: Corner[], flameShift: number): ShipShape => {
  const outline = mirrored(half)
  const hole = inset(outline)
  const pieces = outline.map((corner, i) => {
    const next = (i + 1) % outline.length
    const corners = [corner, outline[next], hole[next], hole[i]]
    return corners.filter((c) => c !== undefined)
  })
  return { outline, holes: [hole], pieces, flameShift }
}

/** What the opponents in the arena fly. All are about as large as the player's ship. */
const OPPONENT_SHAPES = {
  /** The stern is as wide as the flame, which completes the diamond. */
  diamond: shipFrom(
    [
      [54, 0],
      [-4, 32],
      [-33, 16],
    ],
    -9
  ),
  /** Two claws that point forwards, with a wide notch between them. */
  fork: shipFrom(
    [
      [0, 0],
      [8, 12],
      [52, 13],
      [-1, 38],
      [-31, 17],
    ],
    -7
  ),
  /** Swept wings and a flat stern. */
  wing: shipFrom(
    [
      [52, 0],
      [20, 13],
      [-14, 38],
      [-32, 17],
    ],
    -8
  ),
  /** Swept wings and a cut-off nose. */
  glider: shipFrom(
    [
      [46, 10],
      [-6, 38],
      [-30, 32],
      [-24, 16],
    ],
    0
  ),
  /** A long hull with a notched tail. */
  swallow: shipFrom(
    [
      [56, 0],
      [4, 24],
      [-34, 26],
      [-20, 0],
    ],
    4
  ),
  /** A flat front and two spikes that point back, with the flame between them. */
  ray: shipFrom(
    [
      [32, 17],
      [10, 36],
      [-26, 35],
      [-14, 13],
    ],
    10
  ),
  /** The ray with a nose. */
  manta: shipFrom(
    [
      [46, 0],
      [28, 17],
      [6, 34],
      [-30, 33],
      [-14, 13],
    ],
    10
  ),
}

export type OpponentLook = keyof typeof OPPONENT_SHAPES

/** What a ship looks like. */
export type ShipLook = 'player' | OpponentLook

export const OPPONENT_LOOKS = Object.keys(OPPONENT_SHAPES) as OpponentLook[]

export const SHIP_SHAPES: Record<ShipLook, ShipShape> = {
  /** An arrowhead with a notch in the stern. */
  player: {
    outline: [
      [-40, 32],
      [56, 0],
      [-40, -32],
      [-24, -16],
      [-24, 16],
    ],
    holes: [
      [
        [-16, 14],
        [32, 0],
        [-16, -14],
      ],
    ],
    pieces: [
      [
        [-40, -32],
        [18, -12],
        [18, -4],
        [-16, -14],
        [-16, -4],
        [-24, -6],
        [-24, -16],
      ],
      [
        [-24, -6],
        [-16, -4],
        [-16, 24],
        [-40, 32],
        [-24, 16],
      ],
      [
        [-16, 24],
        [56, 0],
        [18, -12],
        [18, -4],
        [32, 0],
        [-16, 14],
      ],
    ],
    flameShift: 0,
  },
  ...OPPONENT_SHAPES,
}

/** The flame behind a ship. It fits the stern of the player's, and moves by `flameShift` for the others. */
export const FLAME: Pick<ShipShape, 'outline' | 'holes'> = {
  outline: [
    [-24, -16],
    [-56, 0],
    [-24, 16],
  ],
  holes: [
    [
      [-24, -8],
      [-40, 0],
      [-24, 8],
    ],
  ],
}
