import type { Champion } from '@neat-evolution/evolution-session'
import { describe, expect, it, vi } from 'vite-plus/test'

vi.mock('@neat-evolution/evolution-session', () => ({
  // A network is hard to tell from another. So each test gets the champion back.
  championExecutor: (_algorithm: unknown, champion: Champion) => champion,
}))

import {
  createFleet,
  type FleetProgress,
  together,
} from '../../src/components/hexagonoids/training/fleet'

const GOALS = ['hunter', 'miner', 'generalist'] as const

const champion = (generation: number) =>
  ({ algorithm: 'neat', generation, fitness: 0 }) as Champion
const newest = (generation: number, ...averages: number[]) => ({
  champion: champion(generation),
  averages,
})
/** A hero that makes so many points with its four ships. */
const hero = (generation: number, average: number) => ({
  champion: champion(generation),
  points: 10 * average,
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
  setNewest('hunter', newest(2))
  setNewest('miner', newest(11))
  setNewest('miner', newest(12))
  expect(picks('miner', 2)).toEqual([12, 12])
  expect(picks('hunter', 1)).toEqual([2])
  expect(picks('generalist', 1)).toEqual([undefined])
})

it('lets heroes take turns', () => {
  const { setHeroes, picks } = start()
  setHeroes('miner', [hero(9, 3000), hero(4, 2000), hero(7, 1000)])
  expect(picks('miner', 4)).toEqual([9, 4, 7, 9])
})

describe('the average of pilots', () => {
  it('is that of the last trials, and unknown before the first one', () => {
    const { setNewest, progress } = start()
    setNewest('miner', newest(1))
    expect(progress().miner).toEqual({ generations: 1, average: undefined })
    setNewest('miner', newest(9, 3000, 2000))
    expect(progress().miner).toEqual({ generations: 9, average: 2500 })
  })

  it('is that of all heroes', () => {
    const { setHeroes, progress } = start()
    setHeroes('miner', [hero(9, 3000), hero(12, 1000)])
    expect(progress().miner).toEqual({ generations: 12, average: 2000 })
  })
})

describe('how far several goals are', () => {
  const fleet: FleetProgress = {
    hunter: { generations: 5, average: 3000 },
    miner: { generations: 3, average: 2000 },
  }

  it('adds the generations and takes the average of the averages', () => {
    expect(together(fleet, ['hunter', 'miner'])).toEqual({
      generations: 8,
      average: 2500,
    })
    expect(together(fleet, ['hunter'])).toEqual(fleet.hunter)
  })

  it('has no average until each of them has one', () => {
    const miner = { generations: 3, average: undefined }
    expect(together({ ...fleet, miner }, ['hunter', 'miner'])).toEqual({
      generations: 8,
      average: undefined,
    })
  })

  it('is unknown until there are pilots for each of them', () => {
    expect(together(fleet, GOALS)).toBeUndefined()
    expect(together({}, [])).toBeUndefined()
  })
})
