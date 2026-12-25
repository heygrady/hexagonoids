/**
 * EXPERIMENT, to be removed. Which cells are lit, and how brightly. The triangles of a cell are
 * worked out once, the first time something flies over it.
 */

import { easeCubicIn } from 'd3-ease'
import { latLngToCell } from 'h3-js'

import {
  CELL_VISITED_DURATION,
  RADIUS,
} from '../../components/hexagonoids/constants'
import { cellMatrices } from './shapes'

const DEG = 180 / Math.PI

export interface Cells {
  visitedAt: Map<string, number>
  shapes: Map<string, Float32Array>
}

export function createCells(): Cells {
  return { visitedAt: new Map(), shapes: new Map() }
}

export function visit(
  cells: Cells,
  point: { x: number; y: number; z: number },
  now: number
): void {
  const length = Math.hypot(point.x, point.y, point.z)
  const cell = latLngToCell(
    Math.asin(point.y / length) * DEG,
    Math.atan2(point.z, point.x) * DEG,
    1
  )
  cells.visitedAt.set(cell, now)
}

/** Write the lit cells into the arrays for one draw. Returns how many triangles there are. */
export function writeCells(
  cells: Cells,
  now: number,
  matrices: Float32Array,
  colors: Float32Array
): number {
  let count = 0
  for (const [cell, visitedAt] of cells.visitedAt) {
    const age = (now - visitedAt) / CELL_VISITED_DURATION
    if (age >= 1) {
      cells.visitedAt.delete(cell)
      continue
    }
    let shape = cells.shapes.get(cell)
    if (shape === undefined) {
      shape = cellMatrices(cell, RADIUS)
      cells.shapes.set(cell, shape)
    }
    const triangles = shape.length / 16
    if ((count + triangles) * 16 > matrices.length) break
    matrices.set(shape, count * 16)
    // The material holds the full opacity, so this is the share of it that is left.
    colors.fill(1, count * 4, (count + triangles) * 4)
    for (let i = 0; i < triangles; i++) {
      colors[(count + i) * 4 + 3] = 1 - easeCubicIn(age)
    }
    count += triangles
  }
  return count
}
