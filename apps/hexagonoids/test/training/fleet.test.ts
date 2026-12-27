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

function start(size?: number) {
  let progress: FleetProgress = {}
  const fleet = createFleet((next) => {
    progress = next
  }, size)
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

it('gives the ships of a population that is alone several networks', () => {
  const { setNewest, picks } = start(3)
  const others = [4, 3, 2, 1].map(champion)
  setNewest('miner', newest(5), others)
  expect(picks('miner', 4)).toEqual([5, 4, 3, 5])
  // The next ship gets the new champion, and the one who has been there longest leaves.
  setNewest('miner', newest(6))
  expect(picks('miner', 4)).toEqual([6, 5, 4, 6])
  // One that starts from nothing has them one after another.
  setNewest('hunter', newest(1))
  expect(picks('hunter', 2)).toEqual([1, 1])
  setNewest('hunter', newest(2))
  expect(picks('hunter', 3)).toEqual([2, 1, 2])
})

describe('the average of pilots', () => {
  it('is that of the last trials, and unknown before the first one', () => {
    const { setNewest, progress } = start()
    setNewest('miner', newest(1))
    expect(progress().miner).toMatchObject({
      generations: 1,
      average: undefined,
    })
    setNewest('miner', newest(9, 3000, 2000))
    expect(progress().miner).toMatchObject({ generations: 9, average: 2500 })
  })

  it('is that of all heroes', () => {
    const { setHeroes, progress } = start()
    setHeroes('miner', [hero(9, 3000), hero(12, 1000)])
    expect(progress().miner).toMatchObject({
      generations: 12,
      average: 2000,
    })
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

  it('counts once what several colonies brought from Home', () => {
    const colony = (generations: number, before: number) => ({
      generations,
      average: 1000,
      origin: { goal: 'hunter' as const, generations: before },
    })
    const colonies: FleetProgress = {
      rust: colony(2005, 2000),
      ultima: colony(2012, 2010),
      amber: colony(2000, 2000),
      pale: { generations: 7, average: 1000 },
    }
    expect(together(colonies, ['amber'])?.generations).toBe(2000)
    const all = together(colonies, ['rust', 'ultima', 'amber', 'pale'])
    expect(all?.generations).toBe(2010 + 5 + 2 + 7)
    // The best heroes can be older than the colony.
    const heroes = { ...colonies, rust: colony(1500, 2000) }
    expect(together(heroes, ['rust'])?.generations).toBe(1500)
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
