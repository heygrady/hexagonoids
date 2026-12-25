import { Vector2 } from '@babylonjs/core/Maths/math.vector'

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

type Corner = [x: number, y: number]

const polygon = (...corners: Corner[]): Vector2[] =>
  corners.map(([x, y]) => new Vector2(x, y))

/** Both halves of a ring, from the half with y >= 0. */
const mirrored = (half: Corner[]): Corner[] => [
  ...half,
  ...half
    .filter(([, y]) => y !== 0)
    .map(([x, y]): Corner => [x, -y])
    .toReversed(),
]

/** The ring moved inwards. `widthAt` says how far, for the edge from corner `i` to the next one. */
const inset = (ring: Corner[], widthAt: (i: number) => number): Corner[] => {
  const cornerAt = (i: number): Corner =>
    ring[(i + ring.length) % ring.length] ?? [0, 0]
  /** A point on the moved edge, and the direction of the edge. */
  const edgeAt = (i: number) => {
    const [x, y] = cornerAt(i)
    const [nextX, nextY] = cornerAt(i + 1)
    const length = Math.hypot(nextX - x, nextY - y)
    const dx = (nextX - x) / length
    const dy = (nextY - y) / length
    const width = widthAt((i + ring.length) % ring.length)
    return { x: x - dy * width, y: y + dx * width, dx, dy }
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
 * A ship from the corners of its left half, from the nose to the stern. All its lines have the same width.
 * `across` names the corners from which a line goes to the other side.
 *
 * Give no ship a line in front of a pointed stern. That looks like a flame, as if it always thrusts.
 */
const shipFrom = (
  half: Corner[],
  flameShift: number,
  { width = 8, across = [] }: { width?: number; across?: number[] } = {}
): ShipShape => {
  const outline = mirrored(half)
  const rim = inset(outline, () => width)
  const cuts = [0, ...across, half.length - 1]
  const holes = cuts.slice(1).map((end, room) => {
    const start = cuts[room] ?? 0
    const side = half.slice(start, end + 1)
    const ring = mirrored(side)
    // Two rooms share the line between them, so each gives way for half of it.
    return inset(ring, (i) => {
      const isFront = i === ring.length - 1 && start > 0
      const isBack = i === side.length - 1 && end < half.length - 1
      return isFront || isBack ? width / 2 : width
    })
  })
  const pieces = outline.map((corner, i) => {
    const next = (i + 1) % outline.length
    const corners = [corner, outline[next], rim[next], rim[i]]
    return corners.filter((c) => c !== undefined)
  })
  return {
    outline: polygon(...outline),
    holes: holes.map((ring) => polygon(...ring)),
    pieces: pieces.map((ring) => polygon(...ring)),
    flameShift,
  }
}

/** What the opponents in the arena fly. All are about as large as the player's ship. */
const OPPONENT_SHAPES = {
  /** Clearly longer than wide, or nobody sees which way it points. */
  triangle: shipFrom(
    [
      [53, 0],
      [-27, 29],
    ],
    -3
  ),
  diamond: shipFrom(
    [
      [54, 0],
      [-6, 32],
      [-36, 0],
    ],
    -4
  ),
  /** Two prongs that point forwards. */
  fork: shipFrom(
    [
      [6, 0],
      [50, 20],
      [2, 38],
      [-30, 17],
    ],
    -6
  ),
  /** A flying wing with cut-off tips. */
  wing: shipFrom(
    [
      [32, 0],
      [2, 49],
      [-21, 49],
      [-6, 17],
    ],
    18
  ),
  /** A thin body with wings that point back. */
  swallow: shipFrom(
    [
      [54, 0],
      [-6, 16],
      [-36, 42],
      [-22, 13],
    ],
    2
  ),
  /** The visitor from the arcade game of 1979, seen from the side. It flies with its dome ahead. */
  saucer: shipFrom(
    [
      [26, 9],
      [9, 18],
      [-9, 46],
      [-26, 18],
    ],
    -2,
    {
      width: 6,
      across: [1, 2],
    }
  ),
}

/** What a ship looks like. */
export type ShipLook = 'player' | keyof typeof OPPONENT_SHAPES

export const OPPONENT_LOOKS = Object.keys(OPPONENT_SHAPES) as Array<
  keyof typeof OPPONENT_SHAPES
>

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
  ...OPPONENT_SHAPES,
}
