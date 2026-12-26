import { createRNG, type RNG } from '@neat-evolution/utils'
import { describe, expect, it } from 'vite-plus/test'

import {
  findCrash,
  findWayOut,
  type Move,
  TURN_SPEED,
} from '../../src/features/pilot/lookAhead.js'
import {
  SHIP_ANGLE,
  type Sighting,
} from '../../src/features/pilot/sightings.js'
import {
  ACCELERATION_RATE,
  RADIUS,
  ROCK_LARGE_RADIUS,
  ROCK_SMALL_RADIUS,
} from '../../src/index.js'

const MARGIN = 1.5 * (Math.PI / 180)
const NERVE = 1.9

/** The same look ahead, written as plainly as possible: every thing at every moment, and the distance each time. */
function lookAhead(
  things: readonly Sighting[],
  { angle, thrust }: Move,
  delay: number
): { crash: number; room: number } {
  const pushFrom = delay + Math.abs(angle) / TURN_SPEED
  let room = Number.POSITIVE_INFINITY
  for (let t = 0.15; t <= 2.4; t += 0.15) {
    const push = ACCELERATION_RATE * 0.75
    const pushed = thrust ? (push * Math.max(0, t - pushFrom) ** 2) / 2 : 0
    for (const thing of things) {
      const x = thing.ahead + thing.speedAhead * t - pushed * Math.cos(angle)
      const y = thing.right + thing.speedRight * t - pushed * Math.sin(angle)
      const left = Math.hypot(x, y) - thing.radius - SHIP_ANGLE - MARGIN
      room = Math.min(room, left)
    }
    if (room < 0) return { crash: t, room }
  }
  return { crash: Number.POSITIVE_INFINITY, room }
}

const directions = Array.from({ length: 12 }, (_, i) => ({
  angle: (i / 12 - 0.5) * Math.PI * 2,
  thrust: true,
}))

function plainWayOut(things: readonly Sighting[], delay: number): Move {
  let best: Move = { angle: 0, thrust: false }
  let outlook = lookAhead(things, best, delay)
  for (const move of directions) {
    const next = lookAhead(things, move, delay)
    const isBetter =
      next.crash === outlook.crash
        ? next.room > outlook.room
        : next.crash > outlook.crash
    if (!isBetter) continue
    best = move
    outlook = next
  }
  return best
}

/** Up to 14 things, near and far, slow and fast. */
function createThings(rng: RNG): Sighting[] {
  const between = (low: number, high: number) => low + rng.gen() * (high - low)
  const reach = between(0.1, 1.2)
  return Array.from({ length: Math.floor(rng.gen() * 15) }, (_, i) => {
    const distance = between(0, reach)
    const bearing = between(-Math.PI, Math.PI)
    return {
      id: `thing-${i}`,
      kind: 'rock',
      ahead: distance * Math.cos(bearing),
      right: distance * Math.sin(bearing),
      speedAhead: between(-0.5, 0.5),
      speedRight: between(-0.5, 0.5),
      distance,
      radius: between(ROCK_SMALL_RADIUS, ROCK_LARGE_RADIUS) / RADIUS,
    }
  })
}

describe('lookAhead', () => {
  it('finds the same crash and the same way out as a plain look ahead', () => {
    const rng = createRNG('look-ahead')
    let crashes = 0
    for (let i = 0; i < 4000; i++) {
      const things = createThings(rng)
      const delay = 0.1 + rng.gen() * 0.1
      const move = {
        angle: (rng.gen() - 0.5) * Math.PI * 2,
        thrust: rng.gen() < 0.7,
      }
      const except = rng.gen() < 0.3 ? things[0] : undefined
      const counted = things.filter((thing) => thing !== except)

      const { crash } = lookAhead(counted, move, delay)
      if (crash < NERVE) crashes++
      expect(findCrash(things, move, delay, Infinity, except)).toBe(crash)
      expect(findCrash(things, move, delay, NERVE, except)).toBe(
        crash < NERVE ? crash : Infinity
      )
      expect(findWayOut(things, delay)).toEqual(plainWayOut(things, delay))
    }
    // Both answers came up often.
    expect(crashes).toBeGreaterThan(400)
    expect(crashes).toBeLessThan(3600)
  })

  it('flies on when there is nothing around', () => {
    expect(findCrash([], { angle: 1, thrust: true }, 0.1, NERVE)).toBe(Infinity)
    // With nothing around, every way is as good as staying.
    expect(findWayOut([], 0.1)).toEqual({ angle: 0, thrust: false })
  })
})
