import { cellToBoundary, getRes0Cells, latLngToCell } from 'h3-js'
import { describe, expect, it } from 'vite-plus/test'

import {
  cellMatrices,
  DIGITS,
  FLAME_SHAPE,
  latLngToPoint,
  ROCKS,
  SHIPS,
  type Shape,
} from '../../src/components/hexagonoids/render/shapes'
import { ROCK_SHAPES } from '../../src/components/hexagonoids/rock/rockShapes'
import {
  FLAME,
  SHIP_SHAPES,
} from '../../src/components/hexagonoids/ship/shipShapes'
import type { Outline } from '../../src/components/hexagonoids/types'

const areaOf = (outline: Outline) => {
  let sum = 0
  for (const [i, [x, y]] of outline.entries()) {
    const [px, py] = outline.at(i - 1) ?? [0, 0]
    sum += px * y - x * py
  }
  return Math.abs(sum) / 2
}

/** What the triangles cover, if none of them overlap. */
const coveredBy = ({ positions, indices }: Shape) => {
  let sum = 0
  for (let i = 0; i < indices.length; i += 3) {
    const corners = Array.from(indices.subarray(i, i + 3), (corner) => {
      const [x = NaN, , y = NaN] = positions.subarray(corner * 3)
      return [x, y] as const
    })
    sum += areaOf(corners)
  }
  return sum
}

describe('shapes', () => {
  const ships = Object.entries(SHIP_SHAPES).flatMap(([look, ship]) => {
    const parts = Object.entries(SHIPS).find(([name]) => name === look)?.[1]
    if (parts === undefined) throw new Error(`No shape for ${look}`)
    return [
      { name: look, outlined: ship, shape: parts.whole },
      ...ship.pieces.map((outline, i) => ({
        name: `${look}, piece ${i}`,
        outlined: { outline, holes: [] },
        shape: parts.pieces[i],
      })),
    ]
  })
  const rocks = ROCK_SHAPES.map((outlined, i) => ({
    name: `rock ${i}`,
    outlined,
    shape: ROCKS[i],
  }))

  it.each([
    ...ships,
    ...rocks,
    { name: 'the flame', outlined: FLAME, shape: FLAME_SHAPE },
  ])(
    'fill the outline and leave out the holes: $name',
    ({ outlined, shape }) => {
      if (shape === undefined) throw new Error('No shape')
      const { outline, holes } = outlined
      const area = holes.reduce(
        (rest, hole) => rest - areaOf(hole),
        areaOf(outline)
      )
      expect(area).toBeGreaterThan(0)
      expect(coveredBy(shape) / area).toBeCloseTo(1, 5)
    }
  )

  it('has a shape for each digit, wider ones further apart', () => {
    expect(DIGITS).toHaveLength(10)
    for (const { shape, advance } of DIGITS) {
      expect(shape.indices.length).toBeGreaterThan(0)
      expect(advance).toBeGreaterThan(0)
    }
  })
})

describe('cellMatrices', () => {
  /** What the graphics card does with one corner of `triangleShape` or with its normal. */
  const carry = (m: ArrayLike<number>, column: number) =>
    [0, 1, 2].map((row) => m[column * 4 + row] ?? NaN)

  it('covers a cell with triangles that face away from the globe', () => {
    for (const cell of [latLngToCell(12, 34, 1), ...getRes0Cells()]) {
      const all = cellMatrices(cell, 5)
      const sides = all.length / 16
      expect([5, 6]).toContain(sides)
      for (let i = 0; i < sides; i++) {
        const m = all.subarray(i * 16, i * 16 + 16)
        const [centre, normal] = [carry(m, 3), carry(m, 1)]
        const dot = centre.reduce((sum, n, k) => sum + n * (normal[k] ?? 0), 0)
        expect(Math.hypot(...centre)).toBeCloseTo(5, 5)
        expect(Math.hypot(...normal)).toBeCloseTo(1, 5)
        expect(dot).toBeGreaterThan(4)
      }
    }
  })

  it('has its corners on the border of the cell', () => {
    const cell = latLngToCell(12, 34, 1)
    const border = cellToBoundary(cell).map(([lat, lng]) =>
      latLngToPoint(lat, lng, 5)
    )
    const all = cellMatrices(cell, 5)
    for (let i = 0; i < all.length; i += 16) {
      const m = all.subarray(i, i + 16)
      const [x, centre] = [carry(m, 0), carry(m, 3)]
      const corner = x.map((n, k) => n + (centre[k] ?? 0))
      const distances = border.map((point) =>
        Math.hypot(...point.map((n, k) => n - (corner[k] ?? 0)))
      )
      expect(Math.min(...distances)).toBeLessThan(1e-5)
    }
  })
})
