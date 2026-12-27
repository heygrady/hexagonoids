/** The hexagons that light up under things that fly over them, and fade. They are decoration. */

import type { SpatialPoint, World } from '@heygrady/hexagonoids-engine'
import { easeCubicIn } from 'd3-ease'
import { latLngToCell } from 'h3-js'

import { CELL_VISITED_DURATION, RADIUS } from '../constants'
import { addCell, type ColoredInstances } from '../render/instances'
import { cellMatrices } from '../render/shapes'
import type { DrawnTest } from './view'

/** 842 cells cover Earth. */
const RESOLUTION = 1

/** Seven cells of one resolution are about as large as one cell of the resolution before. This is so for their area. */
const FINER = Math.sqrt(7)

/**
 * The resolution at which the cells of a world are most like those of Earth. There is nothing in between, so on the ground they are
 * from 0.6 to 1.4 times as wide.
 */
export const resolutionOf = ({ radius }: World): number =>
  Math.max(
    0,
    Math.round(RESOLUTION + Math.log(radius / RADIUS) / Math.log(FINER))
  )

const DEGREES = 180 / Math.PI

/** The cell that holds a point of the globe. */
export const cellAt = ({ x, y, z }: SpatialPoint, resolution: number): string =>
  latLngToCell(
    Math.asin(Math.max(-1, Math.min(1, y))) * DEGREES,
    Math.atan2(z, x) * DEGREES,
    resolution
  )

/** A cell, ready to be drawn. */
interface CellShape {
  triangles: Float32Array
  centre: SpatialPoint
  /** From the centre to the corner that is furthest away. */
  radius: number
}

export interface Cells {
  /** Light the cell under a point. */
  visit(point: SpatialPoint, now: number): void
  /** Add the cells that are still lit to a list. */
  fill(
    list: ColoredInstances,
    now: number,
    isDrawn: DrawnTest,
    /** How much of the light is left at a point, from 0 to 1. */
    fadeAt: (point: SpatialPoint) => number
  ): void
  /** Put them all out. */
  clear(): void
}

export function createCells(world: World): Cells {
  const { radius: globe } = world
  const resolution = resolutionOf(world)
  const visitedAt = new Map<string, number>()
  // Worked out when something first flies over a cell, and then kept.
  const shapes = new Map<string, CellShape>()

  const shapeOf = (cell: string): CellShape => {
    const known = shapes.get(cell)
    if (known !== undefined) return known
    const triangles = cellMatrices(cell, globe)
    // Every triangle starts in the middle of the cell.
    const [x = 0, y = 0, z = 0] = triangles.subarray(12, 15)
    const centre = { x: x / globe, y: y / globe, z: z / globe }
    let radius = 0
    for (let i = 0; i < triangles.length; i += 16) {
      // The first column goes from the middle to a corner.
      radius = Math.max(radius, Math.hypot(...triangles.subarray(i, i + 3)))
    }
    const shape = { triangles, centre, radius }
    shapes.set(cell, shape)
    return shape
  }

  return {
    visit(point, now) {
      visitedAt.set(cellAt(point, resolution), now)
    },
    fill(list, now, isDrawn, fadeAt) {
      for (const [cell, at] of visitedAt) {
        const age = (now - at) / CELL_VISITED_DURATION
        if (age >= 1) {
          visitedAt.delete(cell)
          continue
        }
        const { triangles, centre, radius } = shapeOf(cell)
        const opacity = (1 - easeCubicIn(age)) * fadeAt(centre)
        if (opacity > 0 && isDrawn(centre, radius)) {
          addCell(list, triangles, opacity)
        }
      }
    },
    clear() {
      visitedAt.clear()
    },
  }
}
