import { describe, expect, it } from 'vite-plus/test'
import {
  createGame,
  easeCircleOut,
  startPlayer,
  step,
  TURN_RATE,
} from '../../../src/index.js'

const DEGREES = 180 / Math.PI
const PLAYER_ID = 'p1'

/** Holds the right button for these steps, and gives back how far the ship turned, in degrees. */
const hold = (steps: number[]): number => {
  const { state, rng } = createGame({ seed: 'turn' })
  startPlayer(state, PLAYER_ID, rng)
  const [ship] = state.ships.values()
  if (ship == null) throw new Error('no ship')
  const before = ship.yaw
  const input = { left: false, right: true, thrust: false, fire: false }
  for (const dtMs of steps) step(state, { [PLAYER_ID]: input }, dtMs, rng)
  return (ship.yaw - before) * DEGREES
}

const evenSteps = (dtMs: number, holdMs: number): number[] =>
  Array.from({ length: Math.round(holdMs / dtMs) }, () => dtMs)

/** The turn as tuned: the easing, half of a 60th of a second late, added up in steps of 0.01 ms. */
const tunedTurn = (holdMs: number): number => {
  let total = 0
  for (let t = 0.005; t < holdMs; t += 0.01) {
    const eased = Math.min(1000, Math.max(0, t - 1000 / 120)) / 1000
    total += (easeCircleOut(eased) * TURN_RATE * 0.01) / 1000
  }
  return total * DEGREES
}

describe('turning at different frame rates', () => {
  // The owner tuned the game by hand at 60 frames a second. These numbers must not move.
  it.each([
    [100, 10.0],
    [200, 30.2],
    [1000, 307.5],
  ])('turns for %i ms at 60 steps a second as it always did', (ms, degrees) => {
    expect(hold(evenSteps(1000 / 60, ms))).toBeCloseTo(degrees, 1)
  })

  describe.each([
    ['30 steps a second', 1000 / 30],
    ['training, 33 ms', 33],
    ['60 steps a second', 1000 / 60],
    ['90 steps a second', 1000 / 90],
    ['144 steps a second', 1000 / 144],
  ])('%s', (_name, dtMs) => {
    it.each([100, 200, 500, 1000])('turns as tuned in about %i ms', (ms) => {
      const steps = evenSteps(dtMs, ms)
      const heldMs = steps.length * dtMs
      expect(Math.abs(hold(steps) - tunedTurn(heldMs))).toBeLessThan(0.5)
    })
  })

  it('turns as tuned when some frames are late', () => {
    const steps = [17, 16, 17, 33, 17, 16, 33, 17, 17, 16]
    const heldMs = steps.reduce((sum, dtMs) => sum + dtMs, 0)
    expect(Math.abs(hold(steps) - tunedTurn(heldMs))).toBeLessThan(1)
  })
})
