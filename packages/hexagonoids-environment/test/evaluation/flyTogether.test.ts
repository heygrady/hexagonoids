import type { StaticExecutor } from '@neat-evolution/executor'
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'

import {
  type CreatePilot,
  flyTogether,
  scoreTogether,
  scoreTogetherBatch,
} from '../../src/evaluation/flyTogether.js'
import { GOALS } from '../../src/evaluation/goals.js'
import type { PackedPhenotype } from '../../src/native/packedPhenotype.js'
import {
  setAcceleratedRunner,
  tryAutoLoadNodeRunner,
} from '../../src/native/registry.js'

const keys = { left: false, right: false, thrust: false, fire: false }
/** Flies, turns and fires all the time, and so hits something now and then. */
const sprinkler: CreatePilot = () => ({
  fly: () => ({ ...keys, thrust: true, fire: true, right: true }),
})
const nothing: CreatePilot = () => ({ fly: () => keys })

const presses = (outputs: number[]): StaticExecutor => {
  const forward = () => outputs
  return { forward, forwardBatch: (batch) => batch.map(forward) }
}

describe('flyTogether', () => {
  it('gives each network its flights, also when there are more networks than seats', () => {
    const results = flyTogether([sprinkler, nothing, sprinkler], 5, 'flights', {
      seats: 2,
    })
    expect(results.map((flights) => flights.length)).toEqual([5, 5, 5])
    for (const flight of results.flat()) {
      expect(flight.deaths).toBe(1)
      expect(flight.elapsedTicks).toBeGreaterThan(0)
      expect(flight.aliveFrames).toBe(flight.elapsedTicks)
      expect(flight.timeAlive).toBe(flight.elapsedTicks * 33)
      expect(flight.score).toBe(
        flight.hits.reduce((sum, { points }) => sum + points, 0)
      )
    }
  })

  it('counts what each network does, and not what the others do', () => {
    const [busy, idle] = flyTogether([sprinkler, nothing], 8, 'who')
    const sum = (key: 'shotsFired' | 'score' | 'fireFrames', of = busy) =>
      of?.reduce((total, flight) => total + flight[key], 0)
    expect(sum('shotsFired')).toBeGreaterThan(20)
    expect(sum('score')).toBeGreaterThan(0)
    expect(sum('shotsFired', idle)).toBe(0)
    expect(sum('score', idle)).toBe(0)
    expect(sum('fireFrames', idle)).toBe(0)
  })

  it('ends a flight that takes too long', () => {
    const config = { maxTicks: 40, seats: 3 }
    const flights = flyTogether([nothing, nothing], 2, 'long', config).flat()
    expect(flights.map((x) => x.elapsedTicks)).toEqual([40, 40, 40, 40])
    expect(flights.map((x) => x.deaths)).toEqual([0, 0, 0, 0])
  })

  it('starts each flight in motion', () => {
    const flights = flyTogether([nothing], 6, 'push', { maxTicks: 10 }).flat()
    for (const flight of flights) {
      expect(flight.distanceTraveled).toBeGreaterThan(0)
    }
  })

  it('gives the same world for the same seed', () => {
    const fly = (seed: string) => flyTogether([sprinkler, nothing], 3, seed)
    expect(fly('a')).toEqual(fly('a'))
    expect(fly('b')).not.toEqual(fly('a'))
  })
})

describe('scoreTogether', () => {
  beforeEach(() => {
    // These tests pass plain JS mock executors (`presses`), so explicitly disable the native runner.
    setAcceleratedRunner(null)
  })
  afterEach(() => {
    tryAutoLoadNodeRunner('auto')
  })

  it('gives each network the average of its flights', () => {
    const networks = [presses([1, 1, 0, 1]), presses([1, 0, 0, 0])]
    const [busy = 0, idle] = scoreTogether(networks, GOALS.miner, 12, 'score')
    expect(busy).toBeGreaterThan(0)
    expect(idle).toBe(0)
  })

  it('takes points away from a network that does not get out of the way', () => {
    const networks = Array(10).fill(presses([1, 1, 0, 1]))
    const score = (closeCalls: boolean) => {
      const goal = { ...GOALS.generalist, closeCalls }
      return scoreTogether(networks, goal, 6, 'close calls')
    }
    const before = score(false)
    const after = score(true)
    // They all press the same keys, so each keeps the same share, and the flights are the same as before.
    const shares = after.map((points, i) => points / (before[i] ?? 0))
    const [share = 1] = shares
    expect(share).toBeLessThan(0.9)
    for (const other of shares) expect(other).toBeCloseTo(share)
    expect([0, 1, 2, 3, 4, 5, 6, 7].map((n) => (n / 8) ** 2)).toContain(share)
  })

  it('appends Hall-of-Fame opponents to the world and slices returned scores to candidates', () => {
    const candidates = [presses([1, 1, 0, 1]), presses([1, 0, 0, 0])]
    const opponents = [presses([1, 1, 0, 1]), presses([1, 0, 1, 1])]
    const withOpponents = scoreTogether(candidates, GOALS.miner, 4, 'hof-js', {
      opponents,
    })
    expect(withOpponents).toHaveLength(candidates.length)

    const allTogether = scoreTogether(
      [...candidates, ...opponents],
      GOALS.miner,
      4,
      'hof-js'
    )
    expect(withOpponents).toEqual(allTogether.slice(0, candidates.length))
  })
})

describe('scoreTogetherBatch', () => {
  afterEach(() => {
    tryAutoLoadNodeRunner('auto')
  })

  it('appends Hall-of-Fame opponents in Rayon batch mode and slices scores to each group candidate count', () => {
    const seenGroupSizes: number[] = []
    const mockPacked = (id: number): StaticExecutor => {
      const forward = () => [0, 0, 0, 0]
      return {
        forward,
        forwardBatch: (batch) => batch.map(forward),
        packedPhenotype: {
          version: 1,
          id,
        } as unknown as PackedPhenotype,
      } as StaticExecutor
    }
    setAcceleratedRunner({
      kind: 'napi',
      flyTogether: () => ({ metrics: [], closeCallShares: [] }),
      flyTogetherBatch: (groups) => {
        for (const group of groups) seenGroupSizes.push(group.length)
        return groups.map((group) => ({
          metrics: group.map((_, i) => [
            {
              score: (i + 1) * 10,
              aliveFrames: 1000,
              elapsedTicks: 1000,
              timeAlive: 90_000,
              timeMoving: 90_000,
              deaths: 1,
              shotsFired: 1,
              thrustFrames: 1000,
              fireFrames: 1,
              leftFrames: 0,
              rightFrames: 0,
              distanceTraveled: 1,
              hits: [{ what: 'rock', points: (i + 1) * 10, speed: 1 }],
            },
          ]),
          closeCallShares: group.map(() => null),
        }))
      },
    })

    const groups = [
      [mockPacked(1), mockPacked(2)],
      [mockPacked(3), mockPacked(4), mockPacked(5)],
    ]
    const opponents = [mockPacked(90), mockPacked(91)]
    const results = scoreTogetherBatch(
      groups,
      { ...GOALS.miner, closeCalls: false },
      2,
      ['batch-0', 'batch-1'],
      { opponents }
    )
    expect(seenGroupSizes).toEqual([4, 5])
    expect(results).toHaveLength(2)
    expect(results[0]).toHaveLength(2)
    expect(results[1]).toHaveLength(3)
    expect(results[0]).toEqual([10, 20])
    expect(results[1]).toEqual([10, 20, 30])
  })
})
