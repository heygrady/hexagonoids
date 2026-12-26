import type { Champion } from '@neat-evolution/evolution-session'
import { describe, expect, it, vi } from 'vite-plus/test'

vi.mock('@neat-evolution/evolution-session', () => ({
  // A network is hard to tell from another. So each test gets the champion back.
  championExecutor: (_algorithm: unknown, champion: Champion) => champion,
}))

import {
  createFleet,
  type FleetProgress,
  SCALES,
  together,
} from '../../src/components/hexagonoids/training/fleet'

const GOALS = ['hunter', 'miner', 'generalist'] as const

const champion = (generation: number) =>
  ({ algorithm: 'neat', generation, fitness: 0 }) as Champion
const hero = (generation: number, average: number) => ({
  champion: champion(generation),
  points: 40 * average,
  flights: 40,
})

function start() {
  let progress: FleetProgress = {}
  const fleet = createFleet((next) => {
    progress = next
  })
  return {
    ...fleet,
    progress: () => progress,
    /** The generations of the next pilots for this goal. */
    picks: (goal: (typeof GOALS)[number], count: number) =>
      Array.from({ length: count }, () =>
        Reflect.get(fleet.pick(goal) ?? {}, 'generation')
      ),
  }
}

it('has no pilot before the first generation is done', () => {
  expect(start().pick('miner')).toBeUndefined()
})

it('gives every ship the newest champion for its goal', () => {
  const { setNewest, picks } = start()
  setNewest('hunter', champion(2), [900])
  setNewest('miner', champion(11), [900])
  setNewest('miner', champion(12), [800, 900])
  expect(picks('miner', 2)).toEqual([12, 12])
  expect(picks('hunter', 1)).toEqual([2])
  expect(picks('generalist', 1)).toEqual([undefined])
})

it('lets heroes take turns', () => {
  const { setHeroes, picks } = start()
  setHeroes('miner', [hero(9, 3000), hero(4, 2000), hero(7, 1000)])
  expect(picks('miner', 4)).toEqual([9, 4, 7, 9])
})

describe('the strength of pilots', () => {
  const strengthOf = (goal: (typeof GOALS)[number], scores: number[]) => {
    const { setNewest, progress } = start()
    setNewest(goal, champion(1), scores)
    return progress()[goal]?.strength ?? Number.NaN
  }

  it('is 0 when they score like the rule-based pilot', () => {
    for (const goal of GOALS) {
      const { average, withoutLuck } = SCALES[goal]
      // Luck adds to the training score of a champion, and not to the points of a hero.
      expect(strengthOf(goal, [average / withoutLuck])).toBeCloseTo(0)
      const { setHeroes, progress } = start()
      setHeroes(goal, [hero(3, average)])
      expect(progress()[goal]?.strength).toBeCloseTo(0)
    }
    expect(strengthOf('miner', [20_000])).toBeGreaterThan(
      strengthOf('miner', [1000]) + 1
    )
  })

  it('counts each goal on a scale of its own', () => {
    // A hunter gets fewer points than a miner that is as good.
    expect(strengthOf('hunter', [3000])).toBeGreaterThan(
      strengthOf('miner', [3000])
    )
  })

  it('is the average of the last champions, so one lucky one changes little', () => {
    const steady = Array<number>(29).fill(5000)
    expect(
      strengthOf('miner', [10_000, ...steady]) -
        strengthOf('miner', [5000, ...steady])
    ).toBeLessThan(0.11)
  })
})

describe('how far several goals are', () => {
  const fleet: FleetProgress = {
    hunter: { generations: 5, strength: 0.52 },
    miner: { generations: 3, strength: -1.1 },
  }

  it('adds the generations and takes the average of the strengths', () => {
    expect(together(fleet, ['hunter', 'miner'])).toEqual({
      generations: 8,
      strength: -0.3,
    })
    expect(together(fleet, ['hunter'])).toEqual({
      generations: 5,
      strength: 0.5,
    })
  })

  it('is unknown until there are pilots for each of them', () => {
    expect(together(fleet, GOALS)).toBeUndefined()
    expect(together({}, [])).toBeUndefined()
  })
})
