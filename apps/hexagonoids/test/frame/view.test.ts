import {
  EARTH,
  pointAround,
  Quaternion,
  ROCK_LARGE_RADIUS,
  Vector3,
  type World,
  worldOf,
} from '@heygrady/hexagonoids-engine'
import { cellToVertexes } from 'h3-js'
import { describe, expect, it } from 'vite-plus/test'

import { MAX_SPEED } from '../../src/components/hexagonoids/constants'
import {
  cellAt,
  createCells,
  resolutionOf,
} from '../../src/components/hexagonoids/frame/cells'
import { NO_LEAN } from '../../src/components/hexagonoids/frame/lean'
import {
  createDrawnTest,
  createHorizonFade,
  createSeenTest,
  createView,
  follow,
  leanAhead,
  lookAt,
  moveTo,
  pointUnderCamera,
  resize,
  tiltAt,
  type View,
  wouldSeeRock,
} from '../../src/components/hexagonoids/frame/view'
import { easeZoom, nextZoom } from '../../src/components/hexagonoids/frame/zoom'
import {
  FIELD_OF_VIEW,
  normalDistance,
} from '../../src/components/hexagonoids/render/camera'
import { createLists } from '../../src/components/hexagonoids/render/instances'

/** All distances that the camera can have in a window. */
const allZooms = (world: World, width: number, height: number) => {
  const view = createView(world, width, height)
  return Array.from({ length: 3 }, () => {
    easeZoom(view, 10_000)
    const { distance } = view
    nextZoom(view)
    return distance
  })
}

/**
 * A point of the globe that is `across` and `upward` of the middle of the screen, as shares of the way out. It
 * is not a number where the screen shows the sky.
 */
const pointOnScreen = (view: View, across: number, upward: number): Vector3 => {
  const { rotation, distance, width, height } = view
  const { radius } = view.world
  const slope = Math.tan(FIELD_OF_VIEW / 2)
  const [dx, dz] = [-across * slope * (width / height), -upward * slope]
  const line = new Vector3(dx, -1, dz).applyRotationQuaternion(tiltAt(view))
  // Walk down the line from the camera until it meets the globe.
  const a = line.lengthSquared()
  const b = -distance * line.y
  const along = (b - Math.sqrt(b * b - a * (distance ** 2 - radius ** 2))) / a
  return line
    .scale(along)
    .addInPlace(new Vector3(0, distance, 0))
    .scale(1 / radius)
    .applyRotationQuaternion(rotation)
}

const gap = (a: Vector3, b: Vector3) => a.subtract(b).length()

const places = [
  new Vector3(1, 0, 0),
  new Vector3(0, 1, 0),
  new Vector3(0, -1, 0),
  new Vector3(-0.6, -0.8, 0),
  new Vector3(0.48, 0.6, -0.64),
]
const [MOON, JUPITER] = [worldOf('moon'), worldOf('jupiter')]
const windows: Array<
  [name: string, width: number, height: number, world: World]
> = [
  ['a wide window', 1280, 720, EARTH],
  ['a very wide window', 1720, 720, EARTH],
  ['a tall window', 390, 844, EARTH],
  ['a wide window over the Moon', 1280, 720, MOON],
  ['a tall window over the Moon', 390, 844, MOON],
  ['a wide window over Jupiter', 1280, 720, JUPITER],
]

it('hangs right above the point that it looks at', () => {
  const view = createView(EARTH, 1280, 720)
  for (const place of places) {
    lookAt(view, place)
    // The camera is a hair's breadth off the middle, or it could not tell which way is up.
    expect(gap(pointUnderCamera(view), place)).toBeLessThan(2e-4)
    expect(gap(pointOnScreen(view, 0, 0), place)).toBeLessThan(2e-4)
  }
})

describe.each(windows)('in %s', (_name, width, height, world) => {
  const { radius } = world
  const normal = normalDistance(world)
  const edge = [-0.99, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 0.99]
  const onScreen = edge.flatMap((x) => edge.map((y) => [x, y] as const))

  const zooms = allZooms(world, width, height)

  it.each(zooms)('draws all that is on the screen from %i away', (distance) => {
    const view = { ...createView(world, width, height), distance }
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

  it.each(zooms)('draws a rock in a corner from %i away', (distance) => {
    const view = { ...createView(world, width, height), distance }
    for (const place of places) {
      lookAt(view, place)
      const isDrawn = createDrawnTest(view)
      const middle = pointOnScreen(view, 0, 0)
      for (const [x, y] of corners) {
        const corner = pointOnScreen(view, x, y)
        // In a very wide window the corners show the sky.
        if (Number.isNaN(corner.x)) continue
        const axis = Vector3.Cross(middle, corner).normalize()
        const turn = Quaternion.RotationAxis(axis, ROCK_LARGE_RADIUS / radius)
        expect(
          isDrawn(corner.applyRotationQuaternion(turn), ROCK_LARGE_RADIUS)
        ).toBe(true)
      }
    }
  })

  it.each(zooms)('draws all lit cells in view from %i away', (distance) => {
    const view = { ...createView(world, width, height), distance }
    for (const place of places) {
      lookAt(view, place)
      const seen = onScreen
        .map(([x, y]) => pointOnScreen(view, x, y))
        .filter(({ x }) => !Number.isNaN(x))
      const cells = createCells(world)
      for (const point of seen) cells.visit(point, 0)
      const { cells: list } = createLists()
      cells.fill(list, 0, createDrawnTest(view), () => 1)

      const all = new Set(
        seen.map((point) => cellAt(point, resolutionOf(world)))
      )
      const triangles = [...all].map((cell) => cellToVertexes(cell).length)
      expect(list.count).toBe(triangles.reduce((sum, n) => sum + n, 0))
    }
  })

  it.each(zooms)('sees what is inside the edges from %i away', (distance) => {
    const view = { ...createView(world, width, height), distance }
    const leans = distance === normal ? [-1, 0, 1] : [0]
    for (const place of places) {
      for (const lean of leans) {
        lookAt(view, place)
        view.lean = { ...NO_LEAN, across: lean, upward: lean }
        const isSeen = createSeenTest(view)
        const answers = (all: Array<readonly [x: number, y: number]>) => {
          const points = all.map(([x, y]) => pointOnScreen(view, x, y))
          return points.filter(({ x }) => !Number.isNaN(x)).map(isSeen)
        }
        expect(answers([...onScreen])).not.toContain(false)
        // Just past an edge there is nothing, however large it is.
        const outside = edge.flatMap((at) => [
          [1.01, at] as const,
          [-1.01, at] as const,
          [at, 1.01] as const,
          [at, -1.01] as const,
        ])
        expect(answers(outside)).not.toContain(true)
      }
      view.lean = NO_LEAN
      // In front of the horizon and not behind it, where that is on the screen.
      if (distance !== zooms[2]) continue
      const isSeen = createSeenTest(view)
      const horizon = Math.acos(radius / distance)
      for (let bearing = 0; bearing < 2 * Math.PI; bearing += 0.3) {
        const at = (angle: number) => pointAround(place, bearing, angle)
        expect(isSeen(at(horizon - 0.01))).toBe(true)
        expect(isSeen(at(horizon + 0.01))).toBe(false)
      }
    }
  })

  it('draws a rock up to the horizon when the whole globe is in view', () => {
    const view = {
      ...createView(world, width, height),
      distance: zooms[2] ?? 0,
    }
    for (const place of places) {
      lookAt(view, place)
      const isDrawn = createDrawnTest(view)
      const isDrawnNormally = createDrawnTest({
        ...view,
        distance: normal,
      })
      const horizon = Math.acos(radius / view.distance)
      for (let bearing = 0; bearing < 2 * Math.PI; bearing += 0.3) {
        const at = (angle: number) => pointAround(place, bearing, angle)
        expect(isDrawn(at(horizon - 0.01), 0)).toBe(true)
        expect(isDrawn(at(horizon + 0.01), ROCK_LARGE_RADIUS)).toBe(true)
        const behind = [at(horizon + 0.5), ROCK_LARGE_RADIUS] as const
        // The corners of a normal window are drawn even there. That is so on Earth, and no part of the globe.
        const inCorner = !view.showsSky && isDrawnNormally(...behind)
        expect(isDrawn(...behind)).toBe(inCorner)
      }
    }
  })

  const leans = [-1, 0, 1].flatMap((x) =>
    [-1, 0, 1].map((y) => [x, y] as const)
  )

  it.each(leans)('draws and sees all in view when it leans %i, %i', (x, y) => {
    const view = createView(world, width, height)
    for (const place of places) {
      lookAt(view, place)
      view.lean = { ...NO_LEAN, across: x, upward: y }
      const isDrawn = createDrawnTest(view)
      const seen = onScreen
        .map(([a, b]) => pointOnScreen(view, a, b))
        .filter((point) => !Number.isNaN(point.x))
      expect(seen.length).toBeGreaterThan(9)
      expect(seen.every((point) => isDrawn(point, 0))).toBe(true)
      expect(seen.every((point) => wouldSeeRock(view, point))).toBe(true)
      expect(wouldSeeRock(view, place.scale(-1))).toBe(false)
    }
  })

  it('answers the rules of the game as if the view were normal', () => {
    const view = createView(world, width, height)
    const far = { ...view, distance: zooms[2] ?? 0 }
    const answers = new Set<boolean>()
    for (let angle = 0; angle < Math.PI; angle += 0.05) {
      const point = pointAround(pointUnderCamera(view), angle * 7, angle)
      answers.add(wouldSeeRock(view, point))
      expect(wouldSeeRock(far, point)).toBe(wouldSeeRock(view, point))
    }
    expect(answers.size).toBe(2)
  })

  it('sees a rock whose edge reaches into the picture, and none far off', () => {
    const view = createView(world, width, height)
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
        expect(wouldSeeRock(view, beyond(ROCK_LARGE_RADIUS / radius))).toBe(
          true
        )
        expect(wouldSeeRock(view, beyond(0.4))).toBe(false)
      }
      expect(wouldSeeRock(view, middle.scale(-1))).toBe(false)
    }
  })
})

it('sees more after the window gets wider', () => {
  const view = createView(EARTH, 720, 720)
  const wide = createView(EARTH, 1440, 720)
  const right = pointOnScreen(wide, 0.95, 0)
  expect(createDrawnTest(view)(right, 0)).toBe(false)
  resize(view, 1440, 720)
  expect(createDrawnTest(view)(right, 0)).toBe(true)
  expect(view).toEqual(wide)
})

it('looks at another world from its normal distance', () => {
  const view = createView(EARTH, 1280, 720)
  nextZoom(view)
  easeZoom(view, 10_000)
  moveTo(view, MOON)
  expect(view).toEqual(createView(MOON, 1280, 720))
})

describe.each([EARTH, MOON, JUPITER])('follow, on $id', (world) => {
  /** How far the camera turns for a ship at that place on the screen. */
  const turn = (across: number, upward: number, milliseconds = 1000 / 60) => {
    const view = createView(world, 1280, 720)
    const before = pointUnderCamera(view)
    const ship = pointOnScreen(view, across, upward)
    follow(view, { ...view }, ship, milliseconds)
    const after = pointUnderCamera(view)
    return {
      angle: 2 * Math.asin(gap(before, after) / 2),
      nearer: gap(before, ship) - gap(after, ship),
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
      // The Moon ends before the sides of the screen.
      const last = world === MOON && x !== 0 ? 0.75 : 0.95
      const near = turn(x * 0.7, y * 0.7)
      const nearest = turn(x * last, y * last)
      expect(near.nearer).toBeGreaterThan(0)
      expect(nearest.angle).toBeGreaterThan(near.angle)
    }
  })

  it('stands still when no time passes', () => {
    expect(turn(0.95, 0, 0).angle).toBeLessThan(1e-9)
  })

  it('keeps up with a ship at top speed, and gets to one behind the globe', () => {
    const view = createView(world, 1280, 720)
    const step = 1000 / 60
    const start = pointUnderCamera(view)
    const shipAt = (angle: number) => pointAround(start, 0.3, angle)
    for (let i = 0; i < 600; i++) {
      const angle = (i * step * MAX_SPEED * world.stretch) / 1000
      follow(view, { ...view }, shipAt(angle), step)
      expect(createSeenTest(view)(shipAt(angle))).toBe(true)
    }
    const other = pointUnderCamera(view).scale(-1)
    const ship = pointAround(other, 0, 0.1)
    for (let i = 0; i < 360; i++) follow(view, { ...view }, ship, step)
    expect(createSeenTest(view)(ship)).toBe(true)
  })
})

it('lets lit cells fade towards the horizon, and not where it looks', () => {
  const view = createView(EARTH, 1280, 720)
  const [place = Vector3.Up()] = places
  lookAt(view, place)
  const fadeAt = createHorizonFade(view)
  const horizon = Math.acos(EARTH.radius / normalDistance(EARTH))
  const [corner, near, edge] = [0.55, 0.75, horizon].map((angle) =>
    fadeAt(pointAround(place, 1, angle))
  )
  expect(corner).toBe(1)
  expect(near).toBeGreaterThan(0.1)
  expect(near).toBeLessThan(0.9)
  expect(edge).toBeCloseTo(0)
})

describe.each([EARTH, MOON, JUPITER])('leanAhead, on $id', (world) => {
  /** The lean after a while, for a ship at a place on the screen that flies at a share of its top speed. */
  const leanOf = (
    at: [across: number, upward: number],
    way: [across: number, upward: number],
    speed: number
  ) => {
    const view = createView(world, 1280, 720)
    const ship = pointOnScreen(view, ...at)
    const flight = new Vector3(-way[0], 0, -way[1]).applyRotationQuaternion(
      view.rotation
    )
    const axis = Vector3.Cross(ship, flight).normalize()
    const angularVelocity = axis.scale(speed * MAX_SPEED * world.stretch)
    const { x, y, z } = ship
    for (let i = 0; i < 300; i++) {
      leanAhead(view, { x, y, z, angularVelocity }, 1000 / 60)
    }
    return view.lean
  }

  it.each([
    [0, 1],
    [0, -1],
    [1, 0],
    [-1, 0],
  ] as const)('leans to the edge that a ship flies at: %i, %i', (x, y) => {
    // Further out on the Moon a ship flies away from the camera more than across the screen.
    const { across, upward } = leanOf([x * 0.6, y * 0.7], [x, y], 1)
    expect(across * x + upward * y).toBeGreaterThan(0.85)
    expect(Math.abs(across * y + upward * x)).toBeLessThan(0.05)
  })

  it('leans more for a faster ship, and for one that is nearer to the edge', () => {
    const upward = (at: number, speed: number) =>
      leanOf([0, at], [0, 1], speed).upward
    expect(upward(0.7, 0.6)).toBeLessThan(upward(0.7, 0.9))
    expect(upward(0.3, 1)).toBeLessThan(upward(0.5, 1))
  })

  it('looks straight down on a slow ship, and on one that leaves the edge', () => {
    for (const { across, upward } of [
      leanOf([0, 0.7], [0, 1], 0),
      leanOf([0, 0.7], [0, 1], 0.29),
      leanOf([0, 0.7], [0, -1], 1),
    ]) {
      expect(Math.hypot(across, upward)).toBeLessThan(0.01)
    }
  })

  it('goes back when the ship is gone, and at once in a new game', () => {
    const view = createView(EARTH, 1280, 720)
    view.lean = { ...NO_LEAN, upward: 1 }
    leanAhead(view, undefined, 1000 / 60)
    expect(view.lean.upward).toBeLessThan(1)
    expect(view.lean.upward).toBeGreaterThan(0.99)
    lookAt(view, { x: 0, y: 0, z: 1 })
    expect(view.lean).toEqual(NO_LEAN)
  })
})
