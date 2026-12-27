import { EARTH, unitPointToQuaternion } from '@heygrady/hexagonoids-engine'
import { afterEach, describe, expect, it, vi } from 'vite-plus/test'

import {
  EXPLOSION_LARGE_LIFETIME,
  EXPLOSION_LARGE_SPEED,
  RADIUS,
} from '../../src/components/hexagonoids/constants'
import { createDebris } from '../../src/components/hexagonoids/frame/debris'
import {
  createLists,
  emptyLists,
  type Instances,
} from '../../src/components/hexagonoids/render/instances'
import {
  SHIP_SHAPES,
  type ShipLook,
} from '../../src/components/hexagonoids/ship/shipShapes'

const [SPEED, LIFETIME] = [EXPLOSION_LARGE_SPEED, EXPLOSION_LARGE_LIFETIME]
const here = unitPointToQuaternion(0.6, 0, 0.8)
const BORN = 5000

afterEach(() => {
  vi.restoreAllMocks()
})

const createReader = () => {
  const lists = createLists()
  const debris = createDebris(EARTH)
  const read = (now: number) => {
    emptyLists(lists)
    debris.fill(lists, now)
    return lists
  }
  return { debris, read }
}

/** How far each one is from where it started, in radians. */
const distances = ({ matrices, count }: Instances) =>
  Array.from({ length: count }, (_, i) => {
    const [x = 0, y = 0, z = 0] = matrices.subarray(i * 16 + 12, i * 16 + 15)
    expect(Math.hypot(x, y, z)).toBeCloseTo(RADIUS, 4)
    return Math.acos(Math.min(1, (x * 0.6 + z * 0.8) / RADIUS))
  })

describe('sparks', () => {
  it('fly six ways, each at its own steady speed', () => {
    const { debris, read } = createReader()
    debris.addSparks(here, SPEED, LIFETIME, BORN)
    expect(distances(read(BORN).bullets).every((d) => d < 1e-3)).toBe(true)

    const [early, late] = [100, 300].map((age) =>
      distances(read(BORN + age).bullets)
    )
    expect(early).toHaveLength(6)
    for (const [i, distance] of (early ?? []).entries()) {
      const speed = distance / 0.1
      expect(speed).toBeGreaterThan(SPEED * 0.98)
      expect(speed).toBeLessThan(SPEED * 2.02)
      expect((late?.[i] ?? 0) / distance).toBeCloseTo(3, 1)
    }
  })

  it('go out one by one, and all within twice the lifetime', () => {
    const { debris, read } = createReader()
    debris.addSparks(here, SPEED, LIFETIME, BORN)
    expect(read(BORN + LIFETIME).bullets.count).toBe(6)
    const halfway = read(BORN + LIFETIME * 1.5).bullets.count
    expect(halfway).toBeLessThanOrEqual(6)
    expect(read(BORN + LIFETIME * 2 + 1).bullets.count).toBe(0)
  })

  it('stand still while the clock does', () => {
    const { debris, read } = createReader()
    debris.addSparks(here, SPEED, LIFETIME, BORN)
    const first = read(BORN + 200).bullets.matrices.slice()
    expect(read(BORN + 200).bullets.matrices).toEqual(first)
  })

  it('go on from where they are when the clock is set back', () => {
    const { debris, read } = createReader()
    debris.addSparks(here, SPEED, LIFETIME, BORN)
    const before = distances(read(BORN + 200).bullets)
    debris.resetClock(BORN + 200, 0)
    expect(distances(read(0).bullets)).toEqual(before)
    expect(read(LIFETIME * 2 - 199).bullets.count).toBe(0)
  })

  it('that are newer than the last picture start when the clock is set back', () => {
    const { debris, read } = createReader()
    debris.addSparks(here, SPEED, LIFETIME, BORN)
    debris.resetClock(BORN - 16, 0)
    expect(distances(read(0).bullets).every((d) => d < 1e-3)).toBe(true)
    expect(distances(read(100).bullets).every((d) => d > 0.004)).toBe(true)
  })
})

describe.each(Object.keys(SHIP_SHAPES) as ShipLook[])('the %s', (look) => {
  it('breaks into its own pieces, with sparks', () => {
    const { debris, read } = createReader()
    debris.addWreck(here, 1, look, BORN)
    const { ships, bullets } = read(BORN)
    expect(bullets.count).toBe(6)
    for (const [name, { whole, pieces }] of Object.entries(ships)) {
      expect(whole.count).toBe(0)
      const expected = name === look ? 1 : 0
      expect(pieces.map(({ count }) => count)).toEqual(
        pieces.map(() => expected)
      )
    }
    expect(ships[look].pieces).toHaveLength(SHIP_SHAPES[look].pieces.length)
  })
})
