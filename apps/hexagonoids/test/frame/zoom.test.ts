import { EARTH } from '@heygrady/hexagonoids-engine'
import { expect, it } from 'vite-plus/test'

import {
  CAMERA_RADIUS,
  RADIUS,
} from '../../src/components/hexagonoids/constants'
import { createView } from '../../src/components/hexagonoids/frame/view'
import { easeZoom, nextZoom } from '../../src/components/hexagonoids/frame/zoom'
import { FIELD_OF_VIEW } from '../../src/components/hexagonoids/render/camera'

const LONG = 10_000

/** The angle that a view covers from the middle of the globe, between its line of sight and the top of the screen. */
const reach = (distance: number) =>
  Math.asin((distance * Math.sin(FIELD_OF_VIEW / 2)) / RADIUS) -
  FIELD_OF_VIEW / 2

it('steps to twice as much, to the whole globe, and back to normal', () => {
  const view = createView(EARTH, 1280, 720)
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
  const view = createView(EARTH, 1280, 720)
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
  const view = createView(EARTH, width, height)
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
    createView(EARTH, 1280, 720),
    createView(EARTH, 1280, 720),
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
