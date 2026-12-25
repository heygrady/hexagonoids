/**
 * Where things are, as the arrays that the graphics card reads. Each frame empties the lists, fills
 * them straight from the state of the game, and gives them to the renderer. The arrays are made once.
 */

import { DIGITS, SHAPES, type ShapeName } from './shapes'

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

/** Everything that changes from one frame to the next, apart from the camera and the light. */
export interface Lists {
  shapes: Record<ShapeName, Instances>
  /** The digits 0 to 9 of the score. */
  digits: Instances[]
  /** The triangles of the lit cells. See `cellMatrices` and `addCell`. */
  cells: ColoredInstances
  /** The triangles of the cells that spawn debug marks in red. Empty in play. */
  markers: Instances
}

/**
 * Room for each list. A thing that does not fit is left out, so these are more than there can be:
 * - 50 rocks, or 7 bullets with the sparks of 9 hits and a ship;
 * - each digit of the score, however long;
 * - all 842 cells of the globe: 830 with 6 sides and 12 with 5;
 * - markers for 50 rocks, the ship and 64 places on the border.
 */
const ROOM = { shape: 256, digit: 16, cells: 5040, markers: 1024 }

export function createInstances(room: number): Instances {
  return { matrices: new Float32Array(room * 16), count: 0 }
}

export function createLists(): Lists {
  return {
    shapes: Object.fromEntries(
      Object.keys(SHAPES).map((name) => [name, createInstances(ROOM.shape)])
    ) as Lists['shapes'],
    digits: DIGITS.map(() => createInstances(ROOM.digit)),
    cells: {
      ...createInstances(ROOM.cells),
      colors: new Float32Array(ROOM.cells * 4).fill(1),
    },
    markers: createInstances(ROOM.markers),
  }
}

export function emptyLists({ shapes, digits, cells, markers }: Lists): void {
  for (const list of Object.values(shapes)) list.count = 0
  for (const list of digits) list.count = 0
  cells.count = 0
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
