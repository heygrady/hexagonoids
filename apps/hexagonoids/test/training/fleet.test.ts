import type { Champion } from '@neat-evolution/evolution-session'
import { describe, expect, it, vi } from 'vite-plus/test'

vi.mock('@neat-evolution/evolution-session', () => ({
  // A network is hard to tell from another. So each test gets the champion back.
  championExecutor: (_algorithm: unknown, champion: Champion) => champion,
}))

import {
  createFleet,
  SCALES,
} from '../../src/components/hexagonoids/training/fleet'

const champion = (generation: number) =>
  ({
    algorithm: 'neat',
    generation,
    fitness: 1000 - generation,
  }) as Champion

/** The generations of the next heroes. */
const picks = (fleet: ReturnType<typeof createFleet>, count: number) =>
  Array.from({ length: count }, () =>
    Reflect.get(fleet.pick() ?? {}, 'generation')
  )

it('has no hero before the first generation is done', () => {
  expect(createFleet().pick()).toBeUndefined()
})

it('lets the populations take turns, the newest heroes first', () => {
  const fleet = createFleet()
  for (const generation of [1, 2]) fleet.add('hunter', champion(generation))
  for (const generation of [11, 12]) fleet.add('miner', champion(generation))
  fleet.add('generalist', champion(21))
  expect(picks(fleet, 6)).toEqual([2, 12, 21, 1, 11, 2])
})

it('keeps its heroes until a population that starts again has caught up', () => {
  const fleet = createFleet()
  for (const generation of [7, 8, 9]) fleet.add('miner', champion(generation))
  for (const generation of [1, 2, 8]) fleet.add('miner', champion(generation))
  expect(picks(fleet, 3)).toEqual([9, 8, 7])
  fleet.add('miner', champion(9))
  fleet.add('miner', champion(10))
  expect(picks(fleet, 3)).toEqual([10, 9, 9])
})

it('drops the oldest hero, even when its score was the highest', () => {
  const fleet = createFleet()
  for (const generation of [1, 2, 3, 4])
    fleet.add('miner', champion(generation))
  expect(picks(fleet, 4)).toEqual([4, 3, 2, 4])
})

describe('the strength of the heroes', () => {
  const add = (
    fleet: ReturnType<typeof createFleet>,
    goal: 'miner' | 'hunter',
    generation: number,
    fitness: number
  ) => fleet.add(goal, { generation, fitness } as Champion)
  /** A fleet in which the other two populations have one champion each. */
  const withOthers = (goal: 'miner' | 'hunter') => {
    const fleet = createFleet()
    for (const name of ['hunter', 'miner', 'generalist'] as const) {
      if (name !== goal) {
        fleet.add(name, { generation: 1, fitness: 0 } as Champion)
      }
    }
    return fleet
  }
  const strengthOf = (goal: 'miner' | 'hunter', fitness: number) => {
    const fleet = withOthers(goal)
    add(fleet, goal, 1, fitness)
    return fleet.strength() ?? Number.NaN
  }

  it('is unknown until each population has a champion', () => {
    const fleet = createFleet()
    expect(fleet.strength()).toBeUndefined()
    for (const goal of ['hunter', 'miner'] as const) add(fleet, goal, 1, 3000)
    expect(fleet.strength()).toBeUndefined()
    fleet.add('generalist', { generation: 1, fitness: 3000 } as Champion)
    expect(fleet.strength()).toBeDefined()
  })

  it('is below zero until they score like the rule-based pilot', () => {
    // The rule-based pilot is at 0 for each goal, and luck adds to a champion's score.
    const fleet = createFleet()
    for (const goal of ['hunter', 'miner', 'generalist'] as const) {
      const { average, withoutLuck } = SCALES[goal]
      const fitness = average / withoutLuck
      fleet.add(goal, { generation: 1, fitness } as Champion)
    }
    expect(fleet.strength()).toBeCloseTo(0)
    expect(strengthOf('miner', 20_000)).toBeGreaterThan(
      strengthOf('miner', 1000) + 1
    )
  })

  it('counts each goal on a scale of its own', () => {
    // A hunter gets fewer points than a miner that is as good.
    expect(strengthOf('hunter', 3000)).toBeGreaterThan(
      strengthOf('miner', 3000)
    )
  })

  it('hardly changes with one lucky generation', () => {
    const fleet = withOthers('miner')
    for (let i = 1; i <= 30; i++) add(fleet, 'miner', i, 5000)
    const before = fleet.strength() ?? Number.NaN
    add(fleet, 'miner', 31, 10_000)
    expect((fleet.strength() ?? Number.NaN) - before).toBeLessThan(0.11)
  })

  it('forgets earlier generations, but not when a population starts again', () => {
    const fleet = withOthers('miner')
    for (let i = 1; i <= 30; i++) add(fleet, 'miner', i, 1000)
    for (let i = 31; i <= 60; i++) add(fleet, 'miner', i, 8000)
    expect(fleet.strength()).toBe(strengthOf('miner', 8000))
    add(fleet, 'miner', 1, 0)
    expect(fleet.strength()).toBe(strengthOf('miner', 8000))
  })
})

it('counts the generations of all populations', () => {
  const fleet = createFleet()
  expect(fleet.generations()).toBe(0)
  for (const generation of [4, 5]) fleet.add('miner', champion(generation))
  fleet.add('hunter', champion(3))
  expect(fleet.generations()).toBe(8)
})
