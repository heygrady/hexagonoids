import {
  Quaternion,
  ROCK_LARGE_RADIUS,
  Vector3,
} from '@heygrady/hexagonoids-engine'
import { cellToVertexes } from 'h3-js'
import { describe, expect, it } from 'vite-plus/test'

import {
  CAMERA_RADIUS,
  RADIUS,
} from '../../src/components/hexagonoids/constants'
import {
  cellAt,
  createCells,
} from '../../src/components/hexagonoids/frame/cells'
import {
  createDrawnTest,
  createView,
  follow,
  lookAt,
  pointUnderCamera,
  resize,
  type View,
  wouldSeeRock,
} from '../../src/components/hexagonoids/frame/view'
import { FIELD_OF_VIEW } from '../../src/components/hexagonoids/render/camera'
import { createLists } from '../../src/components/hexagonoids/render/instances'

/**
 * A point of the globe that is `across` and `upward` of the middle of the screen, as shares of the way out. It
 * is not a number where the screen shows the sky.
 */
const pointOnScreen = (
  { rotation, width, height }: View,
  across: number,
  upward: number
): Vector3 => {
  const slope = Math.tan(FIELD_OF_VIEW / 2)
  const [dx, dz] = [-across * slope * (width / height), -upward * slope]
  // Walk down the line from the camera until it meets the globe.
  const a = dx * dx + dz * dz + 1
  const along =
    (CAMERA_RADIUS -
      Math.sqrt(CAMERA_RADIUS ** 2 - a * (CAMERA_RADIUS ** 2 - RADIUS ** 2))) /
    a
  return new Vector3(dx * along, CAMERA_RADIUS - along, dz * along)
    .scale(1 / RADIUS)
    .applyRotationQuaternion(rotation)
}

const distance = (a: Vector3, b: Vector3) => a.subtract(b).length()

const places = [
  new Vector3(1, 0, 0),
  new Vector3(0, 1, 0),
  new Vector3(0, -1, 0),
  new Vector3(-0.6, -0.8, 0),
  new Vector3(0.48, 0.6, -0.64),
]
const windows: Array<[name: string, width: number, height: number]> = [
  ['a wide window', 1280, 720],
  ['a very wide window', 1720, 720],
  ['a tall window', 390, 844],
]

it('hangs right above the point that it looks at', () => {
  const view = createView(1280, 720)
  for (const place of places) {
    lookAt(view, place)
    // The camera is a hair's breadth off the middle, or it could not tell which way is up.
    expect(distance(pointUnderCamera(view), place)).toBeLessThan(2e-4)
    expect(distance(pointOnScreen(view, 0, 0), place)).toBeLessThan(2e-4)
  }
})

describe.each(windows)('in %s', (_name, width, height) => {
  const edge = [-0.99, -0.5, 0, 0.5, 0.99]
  const onScreen = edge.flatMap((x) => edge.map((y) => [x, y] as const))

  it('draws everything that is on the screen, and not the far side', () => {
    const view = createView(width, height)
    for (const place of places) {
      lookAt(view, place)
      const isDrawn = createDrawnTest(view)
      const seen = onScreen
        .map(([x, y]) => pointOnScreen(view, x, y))
        .filter(({ x }) => !Number.isNaN(x))
      expect(seen.length).toBeGreaterThan(9)
      expect(seen.every((point) => isDrawn(point, 0))).toBe(true)
      expect(isDrawn(place.scale(-1), ROCK_LARGE_RADIUS)).toBe(false)
      expect(isDrawn(pointOnScreen(view, 0, 0).scale(-1), 0)).toBe(false)
    }
  })

  const corners = [
    [-1, -1],
    [-1, 1],
    [1, -1],
    [1, 1],
  ] as const

  it('draws a rock while a part of it is in a corner', () => {
    const view = createView(width, height)
    for (const place of places) {
      lookAt(view, place)
      const isDrawn = createDrawnTest(view)
      const middle = pointOnScreen(view, 0, 0)
      for (const [x, y] of corners) {
        const corner = pointOnScreen(view, x, y)
        // In a very wide window the corners show the sky.
        if (Number.isNaN(corner.x)) continue
        const axis = Vector3.Cross(middle, corner).normalize()
        const turn = Quaternion.RotationAxis(axis, ROCK_LARGE_RADIUS / RADIUS)
        expect(
          isDrawn(corner.applyRotationQuaternion(turn), ROCK_LARGE_RADIUS)
        ).toBe(true)
      }
    }
  })

  it('draws a lit cell while a part of it is in view', () => {
    const view = createView(width, height)
    for (const place of places) {
      lookAt(view, place)
      const seen = onScreen
        .map(([x, y]) => pointOnScreen(view, x, y))
        .filter(({ x }) => !Number.isNaN(x))
      const cells = createCells()
      for (const point of seen) cells.visit(point, 0)
      const { cells: list } = createLists()
      cells.fill(list, 0, createDrawnTest(view))

      const all = new Set(seen.map((point) => cellAt(point)))
      const triangles = [...all].map((cell) => cellToVertexes(cell).length)
      expect(list.count).toBe(triangles.reduce((sum, n) => sum + n, 0))
    }
  })

  it('sees a rock whose edge reaches into the picture, and none far off', () => {
    const view = createView(width, height)
    for (const place of places) {
      lookAt(view, place)
      const middle = pointOnScreen(view, 0, 0)
      for (const [x, y] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const) {
        const border = pointOnScreen(view, x, y)
        // In a very wide window the sides show the sky.
        if (Number.isNaN(border.x)) continue
        const axis = Vector3.Cross(middle, border).normalize()
        const beyond = (radians: number) =>
          border.applyRotationQuaternion(Quaternion.RotationAxis(axis, radians))
        expect(wouldSeeRock(view, border)).toBe(true)
        expect(wouldSeeRock(view, beyond(ROCK_LARGE_RADIUS / RADIUS))).toBe(
          true
        )
        expect(wouldSeeRock(view, beyond(0.4))).toBe(false)
      }
      expect(wouldSeeRock(view, middle.scale(-1))).toBe(false)
    }
  })
})

it('sees more after the window gets wider', () => {
  const view = createView(720, 720)
  const wide = createView(1440, 720)
  const right = pointOnScreen(wide, 0.95, 0)
  expect(createDrawnTest(view)(right, 0)).toBe(false)
  resize(view, 1440, 720)
  expect(createDrawnTest(view)(right, 0)).toBe(true)
  expect(view).toEqual(wide)
})

describe('follow', () => {
  /** How far the camera turns for a ship at that place on the screen. */
  const turn = (across: number, upward: number, milliseconds = 1000 / 60) => {
    const view = createView(1280, 720)
    const before = pointUnderCamera(view)
    const ship = pointOnScreen(view, across, upward)
    follow(view, { ...view }, ship, milliseconds)
    const after = pointUnderCamera(view)
    return {
      angle: 2 * Math.asin(distance(before, after) / 2),
      nearer: distance(before, ship) - distance(after, ship),
    }
  }

  it('leaves the camera alone while the ship is around the middle', () => {
    expect(turn(0, 0).angle).toBe(0)
    expect(turn(0.1, 0.02).angle).toBe(0)
  })

  it('goes after a ship near an edge, and faster the nearer it is', () => {
    for (const [x, y] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
      [0.8, 0.8],
    ] as const) {
      const near = turn(x * 0.7, y * 0.7)
      const nearest = turn(x * 0.95, y * 0.95)
      expect(near.nearer).toBeGreaterThan(0)
      expect(nearest.angle).toBeGreaterThan(near.angle)
    }
  })

  it('stands still when no time passes', () => {
    expect(turn(0.95, 0, 0).angle).toBeLessThan(1e-9)
  })
})
