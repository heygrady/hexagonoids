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
import {
  addCell,
  type ColoredInstances,
} from '../../components/hexagonoids/render/instances'
import { cellMatrices } from '../../components/hexagonoids/render/shapes'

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

/** Add the cells that are lit to the list. */
export function writeCells(
  cells: Cells,
  now: number,
  list: ColoredInstances
): void {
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
    addCell(list, shape, 1 - easeCubicIn(age))
  }
}
