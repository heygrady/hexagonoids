import { Quaternion, Vector3 } from '@heygrady/hexagonoids-engine'
import { getRes0Cells, cellToChildren } from 'h3-js'
import { describe, expect, it } from 'vite-plus/test'

import {
  addCell,
  addCircle,
  addInstance,
  addTriangles,
  createInstances,
  createLists,
  emptyLists,
} from '../../src/components/hexagonoids/render/instances'
import { cellMatrices } from '../../src/components/hexagonoids/render/shapes'

describe('addCircle', () => {
  it('puts a circle around a point, and says in the free column how to draw it', () => {
    const { circles } = createLists().map
    const q = Quaternion.RotationAxis(new Vector3(0, 0, 1), 0.3)
    const line = { line: 0.01, fade: 0.75, before: 0.1, after: 0.2 }
    addCircle(circles, q, { x: 1, y: 2, z: 3 }, 0, 5, line, [1, 0.5, 0, 0.8])
    expect(circles.count).toBe(1)
    const matrix = Array.from(circles.matrices.subarray(0, 16))
    const across = new Vector3(5, 0, 0).applyRotationQuaternion(q)
    const near = (numbers: number[]) =>
      numbers.map((number) => expect.closeTo(number, 5))
    expect(matrix).toEqual(
      near([
        across.x,
        across.y,
        across.z,
        0,
        0.2,
        0.1,
        0.01,
        0.75,
        0,
        0,
        5,
        0,
        1,
        2,
        3,
        1,
      ])
    )
    expect(Array.from(circles.colors.subarray(0, 4))).toEqual(
      near([1, 0.5, 0, 0.8])
    )
  })

  it('can be a flat band, and hide what is in front of its middle', () => {
    const { circles } = createLists().map
    const none = { x: 0, y: 0, z: 0 }
    const look = { band: 0.25, front: 1 }
    addCircle(circles, Quaternion.Identity(), none, 0, 5, look, [1, 1, 1, 1])
    const [front, line, band] = [3, 6, 11].map((i) => circles.matrices[i])
    expect([front, line, band]).toEqual([1, 0, 0.25])
  })

  it('leaves out what does not fit', () => {
    const { circles } = createLists().map
    const room = circles.matrices.length / 16
    for (let i = 0; i <= room; i++) {
      const none = { x: i, y: 0, z: 0 }
      addCircle(
        circles,
        Quaternion.Identity(),
        none,
        0,
        1,
        { line: 1 },
        [1, 1, 1, 1]
      )
    }
    expect(circles.count).toBe(room)
    expect(circles.matrices.at(-4)).toBe(room - 1)
  })
})

describe('addInstance', () => {
  it('turns, scales and moves a shape, and then carries it round the globe', () => {
    const list = createInstances(50)
    for (let i = 0; i < 50; i++) {
      const q = Quaternion.RotationYawPitchRoll(i * 1.7, i * 0.31, i * 0.77)
      const [x, y, z, yaw, scale] = [i / 9, 5, -i / 7, i * 0.53, 0.01 * (i + 1)]
      addInstance(list, q, x, y, z, yaw, scale)

      const matrix = list.matrices.subarray(i * 16, i * 16 + 16)
      const own = Quaternion.RotationAxis(Vector3.Up(), yaw)
      for (const corner of [
        [0, 0, 0],
        [1, 0, 0],
        [0, 1, 0],
        [0, 0, 1],
      ]) {
        // What the graphics card does with a corner.
        const drawn = [0, 1, 2].map((row) =>
          [...corner, 1].reduce(
            (sum, n, column) => sum + n * (matrix[column * 4 + row] ?? NaN),
            0
          )
        )
        const wanted = new Vector3(corner[0], corner[1], corner[2])
          .scale(scale)
          .applyRotationQuaternion(own)
          .addInPlace(new Vector3(x, y, z))
          .applyRotationQuaternion(q)
        expect(drawn[0]).toBeCloseTo(wanted.x, 5)
        expect(drawn[1]).toBeCloseTo(wanted.y, 5)
        expect(drawn[2]).toBeCloseTo(wanted.z, 5)
      }
      expect(matrix[15]).toBe(1)
    }
    expect(list.count).toBe(50)
  })

  it('leaves out what does not fit', () => {
    const list = createInstances(1)
    const q = { x: 0, y: 0, z: 0, w: 1 }
    addInstance(list, q, 0, 5, 0, 0, 1)
    const first = Array.from(list.matrices)
    addInstance(list, q, 1, 5, 0, 0, 1)
    expect(list.count).toBe(1)
    expect(Array.from(list.matrices)).toEqual(first)
  })
})

describe('cells', () => {
  it('have room for all of Home, each with its own opacity', () => {
    const { cells } = createLists()
    const all = getRes0Cells().flatMap((cell) => cellToChildren(cell, 1))
    expect(all).toHaveLength(842)
    let expected = 0
    for (const [i, cell] of all.entries()) {
      const triangles = cellMatrices(cell, 5)
      addCell(cells, triangles, i / 842)
      expected += triangles.length / 16
    }
    expect(cells.count).toBe(expected)
    expect(cells.count * 16).toBeLessThan(cells.matrices.length)
    expect(Array.from(cells.colors.slice(0, 4))).toEqual([1, 1, 1, 0])
    expect(cells.colors[cells.count * 4 - 1]).toBeCloseTo(841 / 842, 5)
  })

  it('are left out whole when they do not fit', () => {
    const list = createInstances(8)
    const [cell = ''] = getRes0Cells()
    const triangles = cellMatrices(cell, 5)
    addTriangles(list, triangles)
    addTriangles(list, triangles)
    expect(list.count).toBe(triangles.length / 16)
  })
})

it('has every list once, and empties them all', () => {
  const lists = createLists()
  const { rocks, ships, flames, bullets, white } = lists
  const parts = Object.values(ships).flatMap((ship) => [
    ship.whole,
    ...ship.pieces,
  ])
  const all = [...rocks, ...parts, flames, bullets]
  expect(white).toHaveLength(all.length)
  expect(new Set(white)).toEqual(new Set(all))
  expect(new Set(white.map(({ name }) => name)).size).toBe(white.length)

  const changing = [...white, lists.cells, lists.words, lists.markers]
  for (const list of changing) list.count = 3
  emptyLists(lists)
  expect(changing.every(({ count }) => count === 0)).toBe(true)
})
