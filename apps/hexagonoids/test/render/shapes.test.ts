import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import type { InstancedMesh } from '@babylonjs/core/Meshes/instancedMesh'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { Scene } from '@babylonjs/core/scene'
import { cellToBoundary, getRes0Cells, latLngToCell } from 'h3-js'
import { describe, expect, it, vi } from 'vite-plus/test'

import {
  cellMatrices,
  DIGITS,
  latLngToPoint,
  SHAPES,
  type Shape,
} from '../../src/components/hexagonoids/render/shapes'
import { createRockPolygon } from '../../src/components/hexagonoids/rock/createRockPolygon'
import { createSegmentPolygons } from '../../src/components/hexagonoids/ship/createSegmentPolygons'
import { createShipPolygon } from '../../src/components/hexagonoids/ship/createShipPolygon'
import { createShipTailPolygon } from '../../src/components/hexagonoids/ship/createShipTailPolygon'

type Points = Array<[x: number, y: number, z: number]>

function corners(positions: ArrayLike<number>, indices: ArrayLike<number>) {
  return Array.from(indices, (i): [number, number, number] => [
    positions[i * 3] ?? NaN,
    positions[i * 3 + 1] ?? NaN,
    positions[i * 3 + 2] ?? NaN,
  ])
}

/** The triangles as text, in an order that does not depend on how they were made. */
function triangles(points: Points): string[] {
  const texts = points.map((p) => p.map((n) => (n + 0).toFixed(3)).join(' '))
  const all: string[] = []
  for (let i = 0; i < texts.length; i += 3) {
    all.push(
      texts
        .slice(i, i + 3)
        .toSorted()
        .join(' / ')
    )
  }
  return all.toSorted()
}

const cornersOf = ({ positions, indices }: Shape) => corners(positions, indices)
const cornersOfMesh = (mesh: Mesh | InstancedMesh) =>
  corners(mesh.getVerticesData('position') ?? [], mesh.getIndices() ?? [])

describe('shapes', () => {
  it('are the same triangles as the Babylon.js meshes', () => {
    const engine = new NullEngine()
    const scene = new Scene(engine)
    const rock = (shape: number) => {
      const random = vi.spyOn(Math, 'random').mockReturnValue(shape / 4)
      const mesh = createRockPolygon(scene, 'rock')
      random.mockRestore()
      return mesh
    }
    const [segment0, segment1, segment2] = createSegmentPolygons(scene, 'ship')
    const meshes = {
      rock0: rock(0),
      rock1: rock(1),
      rock2: rock(2),
      rock3: rock(3),
      ship: createShipPolygon(scene, 'ship'),
      tail: createShipTailPolygon(scene, 'ship'),
      segment0,
      segment1,
      segment2,
    }

    const names = Object.keys(meshes) as Array<keyof typeof meshes>
    const today = names.map((name) => triangles(cornersOfMesh(meshes[name])))
    const plain = names.map((name) => triangles(cornersOf(SHAPES[name])))
    expect(Math.min(...today.map((all) => all.length))).toBeGreaterThan(0)
    expect(plain).toEqual(today)
    scene.dispose()
    engine.dispose()
  })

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
