/**
 * Where things are, as the arrays that the graphics card reads. Each frame empties the lists, fills
 * them straight from the state of the game, and gives them to the renderer. The arrays are made once.
 */

import type { ShipLook } from '../ship/shipShapes'
import {
  BULLET,
  DIGITS,
  FLAME_SHAPE,
  ROCKS,
  type Shape,
  type ShipParts,
  SHIPS,
} from './shapes'

export interface Rotation {
  x: number
  y: number
  z: number
  w: number
}

/** One matrix for each time that a shape is drawn. Nothing is drawn when `count` is 0. */
export interface Instances {
  matrices: Float32Array
  count: number
}

/** A colour for each matrix as well: red, green, blue and opacity. */
export interface ColoredInstances extends Instances {
  colors: Float32Array
}

/** Every place where one shape is drawn, in the white material that ships, rocks and the score share. */
export interface ShapeInstances extends Instances {
  readonly name: string
  readonly shape: Shape
}

/** Everything that changes from one frame to the next, apart from the camera and the light. */
export interface Lists {
  /** One for each shape that a rock can have. */
  readonly rocks: ShapeInstances[]
  /** One for each kind of ship, and one for each of the pieces that it breaks into. */
  readonly ships: Record<
    ShipLook,
    { whole: ShapeInstances; pieces: ShapeInstances[] }
  >
  readonly flames: ShapeInstances
  /** Bullets, and the sparks that look like them. */
  readonly bullets: ShapeInstances
  /** The digits 0 to 9 of the score. */
  readonly digits: ShapeInstances[]
  /** All of the lists above, in one row. */
  readonly white: ShapeInstances[]
  /** The triangles of the lit cells. See `cellMatrices` and `addCell`. */
  readonly cells: ColoredInstances
  /** The triangles of the words and ships of the hud. See `frame/lines.ts`. */
  readonly words: ColoredInstances
  /** The triangles of the cells that spawn debug marks in red. Empty in play. */
  readonly markers: Instances
}

/**
 * Room for each list. A thing that does not fit is left out, so these are more than there can be:
 * - all rocks of a game, should they have the same shape: about 200 on the globe with many rocks;
 * - the bullets of the overseer's world, where 30 pilots shoot at most 7 each, and the 6 sparks of each thing that they
 *   hit. With the whole globe in view and nobody ever letting go of the trigger, that is 190;
 * - a flame for each of 31 ships;
 * - a few: the player's ship and lives, 5 other ships that look the same and their wreckage, or the same digit again and
 *   again;
 * - all 842 cells of the globe: 830 with 6 sides and 12 with 5;
 * - the triangles of the board of the arena, when it is open and has 10 opponents with many points: 1600;
 * - markers for 50 rocks, the ship and 64 places on the border.
 */
const ROOM = {
  rocks: 256,
  bullets: 512,
  flames: 32,
  few: 16,
  cells: 5040,
  words: 3072,
  markers: 1024,
}

export function createInstances(room: number): Instances {
  return { matrices: new Float32Array(room * 16), count: 0 }
}

const createColoredInstances = (room: number): ColoredInstances => ({
  ...createInstances(room),
  colors: new Float32Array(room * 4).fill(1),
})

export function createLists(): Lists {
  const white: ShapeInstances[] = []
  const add = (name: string, shape: Shape, room: number) => {
    const list = { ...createInstances(room), name, shape }
    white.push(list)
    return list
  }
  const addShip = (look: string, { whole, pieces }: ShipParts) => ({
    whole: add(look, whole, ROOM.few),
    pieces: pieces.map((piece, i) => add(`${look}-${i}`, piece, ROOM.few)),
  })

  return {
    rocks: ROCKS.map((rock, i) => add(`rock-${i}`, rock, ROOM.rocks)),
    ships: Object.fromEntries(
      Object.entries(SHIPS).map(([look, ship]) => [look, addShip(look, ship)])
    ) as Lists['ships'],
    flames: add('flame', FLAME_SHAPE, ROOM.flames),
    bullets: add('bullet', BULLET, ROOM.bullets),
    digits: DIGITS.map(({ shape }, i) => add(`digit-${i}`, shape, ROOM.few)),
    white,
    cells: createColoredInstances(ROOM.cells),
    words: createColoredInstances(ROOM.words),
    markers: createInstances(ROOM.markers),
  }
}

export function emptyLists({ white, cells, words, markers }: Lists): void {
  for (const list of white) list.count = 0
  cells.count = 0
  words.count = 0
  markers.count = 0
}

/** Add the triangles of a whole cell, from `cellMatrices`. */
export function addTriangles(list: Instances, triangles: Float32Array): void {
  const start = list.count * 16
  if (start + triangles.length > list.matrices.length) return
  list.matrices.set(triangles, start)
  list.count += triangles.length / 16
}

/** Add a lit cell. `opacity` is the share of the full opacity that is left. */
export function addCell(
  list: ColoredInstances,
  triangles: Float32Array,
  opacity: number
): void {
  const first = list.count
  addTriangles(list, triangles)
  for (let i = first; i < list.count; i++) list.colors[i * 4 + 3] = opacity
}

/**
 * Add one thing to a list: turned by `yaw`, sized by `scale`, moved to `(x, y, z)`, and then carried
 * round the globe by `q`. A thing on the ground is at `(0, RADIUS, 0)`.
 */
export function addInstance(
  list: Instances,
  q: Rotation,
  x: number,
  y: number,
  z: number,
  yaw: number,
  scale: number
): void {
  const m = list.matrices
  const o = list.count * 16
  if (o === m.length) return
  list.count++

  // The three columns of the rotation that q makes.
  const xx = 1 - 2 * (q.y * q.y + q.z * q.z)
  const xy = 2 * (q.x * q.y + q.w * q.z)
  const xz = 2 * (q.x * q.z - q.w * q.y)
  const yx = 2 * (q.x * q.y - q.w * q.z)
  const yy = 1 - 2 * (q.x * q.x + q.z * q.z)
  const yz = 2 * (q.y * q.z + q.w * q.x)
  const zx = 2 * (q.x * q.z + q.w * q.y)
  const zy = 2 * (q.y * q.z - q.w * q.x)
  const zz = 1 - 2 * (q.x * q.x + q.y * q.y)

  const cos = Math.cos(yaw) * scale
  const sin = Math.sin(yaw) * scale
  m[o] = xx * cos - zx * sin
  m[o + 1] = xy * cos - zy * sin
  m[o + 2] = xz * cos - zz * sin
  m[o + 3] = 0
  m[o + 4] = yx * scale
  m[o + 5] = yy * scale
  m[o + 6] = yz * scale
  m[o + 7] = 0
  m[o + 8] = xx * sin + zx * cos
  m[o + 9] = xy * sin + zy * cos
  m[o + 10] = xz * sin + zz * cos
  m[o + 11] = 0
  m[o + 12] = xx * x + yx * y + zx * z
  m[o + 13] = xy * x + yy * y + zy * z
  m[o + 14] = xz * x + yz * y + zz * z
  m[o + 15] = 1
}
