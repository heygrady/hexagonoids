import { EARTH, type SpatialPoint, Vector3 } from '@heygrady/hexagonoids-engine'
import { expect, it } from 'vite-plus/test'

import { CELL_VISITED_DURATION } from '../../src/components/hexagonoids/constants'
import { createCells } from '../../src/components/hexagonoids/frame/cells'
import { createLists } from '../../src/components/hexagonoids/render/instances'

const everywhere = (_point: SpatialPoint) => true
const noFade = (_point: SpatialPoint) => 1
const here = new Vector3(1, 0, 0)
const there = new Vector3(0, 0, 1)

/** The opacity of each lit cell. A cell is five or six triangles with the same one. */
const createReader = () => {
  const { cells: list } = createLists()
  const cells = createCells(EARTH)
  const read = (now: number, isDrawn = everywhere, fadeAt = noFade) => {
    list.count = 0
    cells.fill(list, now, isDrawn, fadeAt)
    const opacities = Array.from(
      { length: list.count },
      (_, i) => list.colors[i * 4 + 3]
    )
    return [...new Set(opacities)]
  }
  return { cells, list, read }
}

it('lights the cell under a thing, and lets it fade', () => {
  const { cells, list, read } = createReader()
  cells.visit(here, 1000)
  const [first = 0] = read(1000)
  expect(first).toBe(1)
  expect([5, 6]).toContain(list.count)

  let last = first
  for (const share of [0.25, 0.5, 0.75, 0.99]) {
    const [opacity = Number.NaN, ...others] = read(
      1000 + CELL_VISITED_DURATION * share
    )
    expect(others).toEqual([])
    expect(opacity).toBeLessThan(last)
    expect(opacity).toBeGreaterThan(0)
    last = opacity
  }
  expect(read(1000 + CELL_VISITED_DURATION)).toEqual([])
  // It fades slowly at first, and then fast.
  cells.visit(here, 5000)
  expect(read(5000 + CELL_VISITED_DURATION / 2)).toEqual([1 - 0.5 ** 3])
})

it('takes light away near the horizon', () => {
  const { cells, list, read } = createReader()
  cells.visit(here, 0)
  expect(read(0, everywhere, () => 0.5)).toEqual([0.5])
  expect(read(0, everywhere, () => 0)).toEqual([])
  expect(list.count).toBe(0)
  expect(read(0)).toEqual([1])
})

it('lights a cell again when something comes back', () => {
  const { cells, read } = createReader()
  cells.visit(here, 0)
  cells.visit(here, CELL_VISITED_DURATION / 2)
  expect(read(CELL_VISITED_DURATION / 2)).toEqual([1])
  expect(read(CELL_VISITED_DURATION)).toHaveLength(1)
})

it('draws only what is in view, and still knows the rest', () => {
  const { cells, read } = createReader()
  cells.visit(here, 0)
  cells.visit(there, 100)
  expect(read(100)).toHaveLength(2)
  expect(read(100, ({ x }) => x > 0.5)).toHaveLength(1)
  expect(read(100)).toHaveLength(2)
})

it('puts them all out', () => {
  const { cells, read } = createReader()
  cells.visit(here, 0)
  cells.clear()
  expect(read(0)).toEqual([])
})
