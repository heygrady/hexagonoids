import { HOME, worldOf } from '@heygrady/hexagonoids-engine'
import { describe, expect, it } from 'vite-plus/test'

import {
  CAMERA_RADIUS,
  RADIUS,
} from '../../src/components/hexagonoids/constants'
import { createView } from '../../src/components/hexagonoids/frame/view'
import {
  COME_BACK_MS,
  comeBack,
  easeZoom,
  nextZoom,
  PULL_BACK_MS,
  pullBack,
} from '../../src/components/hexagonoids/frame/zoom'
import { FIELD_OF_VIEW } from '../../src/components/hexagonoids/render/camera'

const LONG = 10_000

/** The angle that a view covers from the middle of the globe, between its line of sight and the top of the screen. */
const reach = (distance: number) =>
  Math.asin((distance * Math.sin(FIELD_OF_VIEW / 2)) / RADIUS) -
  FIELD_OF_VIEW / 2

it('steps to twice as much, to the whole globe, and back to normal', () => {
  const view = createView(HOME, 1280, 720)
  const step = () => {
    nextZoom(view)
    easeZoom(view, LONG)
    return view.distance
  }
  expect(reach(step()) / reach(CAMERA_RADIUS)).toBeCloseTo(2, 1)
  // Nothing of the globe is past the top of the screen.
  expect(reach(step())).toBeNaN()
  expect(step()).toBe(CAMERA_RADIUS)
})

it('has the map after the globe only where there is one', () => {
  const view = createView(HOME, 1280, 720)
  const steps = (hasMap: boolean) =>
    Array.from({ length: 4 }, () => {
      nextZoom(view, hasMap)
      return view.zoom
    })
  expect(steps(true)).toEqual(['further', 'globe', 'map', 'normal'])
  expect(steps(false)).toEqual(['further', 'globe', 'normal', 'further'])
})

it.each([
  [1280, 720],
  [3440, 720],
  [720, 720],
  [390, 844],
])('fits the globe in a window of %i by %i', (width, height) => {
  const view = createView(HOME, width, height)
  nextZoom(view)
  nextZoom(view)
  easeZoom(view, LONG)
  const globe = Math.tan(Math.asin(RADIUS / view.distance))
  const screen = Math.tan(FIELD_OF_VIEW / 2) * Math.min(1, width / height)
  expect(globe / screen).toBeLessThan(0.98)
  expect(globe / screen).toBeGreaterThan(0.9)
})

it('goes there smoothly, and as fast at any frame rate', () => {
  const [slow, fast] = [
    createView(HOME, 1280, 720),
    createView(HOME, 1280, 720),
  ]
  nextZoom(slow)
  nextZoom(fast)
  let before = slow.distance
  for (let i = 0; i < 90; i++) {
    easeZoom(slow, 1000 / 60)
    for (let k = 0; k < 4; k++) easeZoom(fast, 1000 / 240)
    expect(slow.distance).toBeGreaterThanOrEqual(before)
    expect(slow.distance - before).toBeLessThan(0.2)
    expect(slow.distance).toBeCloseTo(fast.distance, 2)
    before = slow.distance
  }
  easeZoom(slow, 0)
  expect(slow.distance).toBe(before)
})

describe('after a round without opponents', () => {
  /** Where the camera is after each of so many pictures. */
  const pictures = (view: ReturnType<typeof createView>, count: number) =>
    Array.from({ length: count }, () => {
      easeZoom(view, 1000 / 60)
      return view.distance
    })
  const fromGlobe = () => {
    const view = createView(HOME, 1280, 720)
    nextZoom(view)
    nextZoom(view)
    easeZoom(view, LONG)
    return view
  }

  it.each([0, 1, 2])(
    'pulls back to the globe and returns, from step %i of the view',
    (steps) => {
      const view = createView(HOME, 1280, 720)
      for (let i = 0; i < steps; i++) nextZoom(view)
      easeZoom(view, LONG)
      const before = view.distance

      pullBack(view)
      const out = pictures(view, (PULL_BACK_MS / 1000) * 60 + 1)
      expect(out.at(-1)).toBeCloseTo(fromGlobe().distance, 5)
      expect(out).toEqual(out.toSorted((a, b) => a - b))
      // It sets off so gently that nobody sees a start.
      expect((out[0] ?? 0) - before).toBeLessThan(0.0001)
      // And it stays there, however often it is told.
      pullBack(view)
      expect(pictures(view, 100).at(-1)).toBeCloseTo(out.at(-1) ?? 0, 5)

      comeBack(view)
      const back = pictures(view, (COME_BACK_MS / 1000) * 60 + 1)
      expect(back.at(-1)).toBeCloseTo(before, 5)
      expect(back).toEqual(back.toSorted((a, b) => b - a))
      expect(view.flight).toBeUndefined()
    }
  )

  it.each(['ultima', 'magnus'] as const)('goes as far as %s needs', (id) => {
    const world = worldOf(id)
    const view = createView(world, 1280, 720)
    const near = view.distance
    pullBack(view)
    easeZoom(view, PULL_BACK_MS)
    const globe = Math.tan(Math.asin(world.radius / view.distance))
    expect(globe / Math.tan(FIELD_OF_VIEW / 2)).toBeCloseTo(0.96, 5)
    comeBack(view)
    easeZoom(view, COME_BACK_MS)
    expect(view.distance).toBeCloseTo(near, 5)
  })

  it('turns round in the middle of its way without a jump', () => {
    const view = createView(HOME, 1280, 720)
    pullBack(view)
    const [last = 0] = pictures(view, 200).slice(-1)
    comeBack(view)
    const [next = 0] = pictures(view, 1)
    expect(Math.abs(next - last)).toBeLessThan(0.001)
  })

  it('does nothing when it has not pulled back', () => {
    const view = createView(HOME, 1280, 720)
    comeBack(view)
    expect(new Set(pictures(view, 10))).toEqual(new Set([CAMERA_RADIUS]))
  })
})
