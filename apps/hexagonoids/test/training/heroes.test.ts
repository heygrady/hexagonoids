// @vitest-environment node
import type { GoalName } from '@heygrady/hexagonoids-environment'
import type { Champion } from '@neat-evolution/evolution-session'
import { beforeEach, expect, it, vi } from 'vite-plus/test'

/** What each champion scores, by its generation. */
const skill = vi.hoisted(() => new Map<number, number>())
const flights = vi.hoisted(() => [] as Array<[number, string]>)

vi.mock('@neat-evolution/evolution-session', () => ({
  championExecutor: (_algorithm: unknown, champion: Champion) => champion,
}))
vi.mock('@heygrady/hexagonoids-environment', () => ({
  GOALS: {},
  flyForGoal: ({ generation }: Champion, _goal: unknown, seed: string) => {
    flights.push([generation, seed])
    return skill.get(generation) ?? 0
  },
}))

import {
  averageOf,
  type Hero,
  HEROES,
  TRIAL_FLIGHTS,
  tryOut,
} from '../../src/components/hexagonoids/training/heroes'

const GOAL: GoalName = 'miner'
const champion = (generation: number, points: number) => {
  skill.set(generation, points)
  // The training score is luck, and must not count.
  return { algorithm: 'neat', generation, fitness: 1e6 } as Champion
}
let seeds = 0
const nextSeed = () => `seed-${seeds++}`
const generations = (heroes: Hero[]) =>
  heroes.map(({ champion }) => champion.generation)

beforeEach(() => {
  skill.clear()
  flights.length = 0
})

it('keeps the best three by what they do in new games', async () => {
  let heroes: Hero[] = []
  for (const [i, points] of [500, 900, 100, 700, 300].entries()) {
    heroes = await tryOut(GOAL, champion(i + 1, points), heroes, nextSeed)
  }
  expect(HEROES).toBe(3)
  expect(generations(heroes)).toEqual([2, 4, 1])
  expect(heroes.map(averageOf)).toEqual([900, 700, 500])
})

it('tries the hero with the fewest flights again, in the same games', async () => {
  const first = await tryOut(GOAL, champion(1, 500), [], nextSeed)
  flights.length = 0
  // Its first trial was lucky.
  skill.set(1, 100)
  const second = await tryOut(GOAL, champion(2, 400), first, nextSeed)
  expect(generations(second)).toEqual([2, 1])
  expect(second.map((hero) => hero.flights)).toEqual([
    TRIAL_FLIGHTS,
    2 * TRIAL_FLIGHTS,
  ])
  expect(averageOf(second[1] as Hero)).toBe(300)

  const seedsOf = (generation: number) =>
    flights.filter(([flown]) => flown === generation).map(([, seed]) => seed)
  expect(new Set(seedsOf(1)).size).toBe(TRIAL_FLIGHTS)
  expect(seedsOf(1)).toEqual(seedsOf(2))
})

it('has each champion only once', async () => {
  const same = champion(1, 500)
  const once = await tryOut(GOAL, same, [], nextSeed)
  const twice = await tryOut(GOAL, same, once, nextSeed)
  expect(twice).toEqual([
    { champion: same, points: 500 * 2 * TRIAL_FLIGHTS, flights: 64 },
  ])
})
