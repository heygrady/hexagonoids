import { Vector3 } from '@heygrady/hexagonoids-engine'
import { describe, expect, it } from 'vite-plus/test'

import {
  CAMERA_RADIUS,
  RADIUS,
} from '../../src/components/hexagonoids/constants'
import {
  type Lean,
  moveLean,
  NO_LEAN,
  tiltOf,
} from '../../src/components/hexagonoids/frame/lean'
import { FIELD_OF_VIEW } from '../../src/components/hexagonoids/render/camera'

const FRAME = 1000 / 60
const lean = (across: number, upward: number): Lean => ({
  ...NO_LEAN,
  across,
  upward,
})

describe('the way to a goal', () => {
  /** The lean in each picture, on its way up and then all the way down. */
  const thereAndBack = () => {
    let now = NO_LEAN
    return Array.from({ length: 600 }, (_, i) => {
      now = moveLean(now, lean(0, i < 300 ? 1 : -1), FRAME)
      return now.upward
    })
  }

  it('goes there, and never past it', () => {
    const all = thereAndBack()
    expect(all[299]).toBeCloseTo(1, 2)
    expect(all[599]).toBeCloseTo(-1, 2)
    expect(Math.max(...all.map(Math.abs))).toBeLessThanOrEqual(1)
  })

  it('starts and turns round without a jerk', () => {
    const all = [0, ...thereAndBack()]
    const speeds = all.slice(1).map((to, i) => (to - (all[i] ?? 0)) * 60)
    const pushes = speeds.slice(1).map((to, i) => (to - (speeds[i] ?? 0)) * 60)
    expect(Math.max(...speeds.map(Math.abs))).toBeLessThan(0.81)
    // It takes a fifth of a second at least to get to that speed.
    expect(Math.max(...pushes.slice(0, 299).map(Math.abs))).toBeLessThan(7)
    expect(Math.abs(speeds[0] ?? 1)).toBeLessThan(0.1)
  })

  it('goes as fast at any frame rate, and stands still in a pause', () => {
    let [slow, fast] = [NO_LEAN, NO_LEAN]
    for (let i = 0; i < 60; i++) {
      slow = moveLean(slow, lean(0.4, 0.3), 1000 / 30)
      for (let k = 0; k < 8; k++)
        fast = moveLean(fast, lean(0.4, 0.3), 1000 / 240)
      expect(slow.upward).toBeCloseTo(fast.upward, 2)
    }
    expect(moveLean(slow, lean(-1, -1), 0)).toEqual(slow)
  })
})

describe('the tilt', () => {
  const HORIZON = Math.asin(RADIUS / CAMERA_RADIUS)
  const half = FIELD_OF_VIEW / 2
  const wide = 16 / 9
  const halfAcross = Math.atan(Math.tan(half) * wide)

  /** The way that the camera looks. Up on the screen is -z, and right is -x. */
  const lookOf = (...args: Parameters<typeof tiltOf>) => {
    const { x, y, z } = new Vector3(0, -1, 0).applyRotationQuaternion(
      tiltOf(...args)
    )
    return { across: Math.atan2(-x, -y), upward: Math.atan2(-z, -y) }
  }

  it('is none without a lean', () => {
    const { x, y, z, w } = tiltOf(NO_LEAN, CAMERA_RADIUS, wide)
    expect([x, y, z, w]).toEqual([0, 0, 0, 1])
  })

  it('goes to the side of the lean, and leaves the horizon at the edge or out', () => {
    for (const way of [1, -1]) {
      const up = lookOf(lean(0, way), CAMERA_RADIUS, wide)
      const right = lookOf(lean(way, 0), CAMERA_RADIUS, wide)
      expect(up.across).toBeCloseTo(0)
      expect(right.upward).toBeCloseTo(0)
      expect(up.upward * way).toBeGreaterThan(0.1)
      expect(right.across * way).toBeGreaterThan(0.03)
      expect(up.upward * way + half).toBeLessThanOrEqual(HORIZON)
      expect(right.across * way + halfAcross).toBeLessThanOrEqual(HORIZON)
      // A wide window shows more at the sides as it is.
      expect(up.upward * way).toBeGreaterThan(2 * right.across * way)
    }
  })

  it('is none where the horizon is on the screen as it is', () => {
    const veryWide = lookOf(lean(1, 0), CAMERA_RADIUS, 3)
    const farAway = lookOf(lean(1, 1), 13.3, wide)
    expect(veryWide.across).toBeCloseTo(0)
    expect(farAway.across).toBeCloseTo(0)
    expect(farAway.upward).toBeCloseTo(0)
  })
})
