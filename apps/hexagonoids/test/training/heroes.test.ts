// @vitest-environment node
import type { Champion } from '@neat-evolution/evolution-session'
import { beforeEach, expect, it, vi } from 'vite-plus/test'

/** The points of each flight of a champion, by its generation. */
const skill = vi.hoisted(() => new Map<number, number>())
const worlds = vi.hoisted(() => [] as Array<[number[], string]>)

vi.mock('@neat-evolution/evolution-session', () => ({
  championExecutor: (_algorithm: unknown, champion: Champion) => champion,
}))
vi.mock('@heygrady/hexagonoids-environment', () => ({
  createNetworkPilot: ({ generation }: Champion) => generation,
  flyTogether: (
    pilots: Array<() => number>,
    flights: number,
    seed: string
  ): Array<Array<{ score: number }>> => {
    const generations = pilots.map((create) => create())
    worlds.push([generations, seed])
    return generations.map((generation) =>
      Array(flights).fill({ score: skill.get(generation) ?? 0 })
    )
  },
}))

import {
  averageOf,
  type Hero,
  HEROES,
  TRIAL_FLIGHTS,
  tryOut,
} from '../../src/components/hexagonoids/training/heroes'

/** An opponent has four ships, and each of them is a flight. */
const ALL_SHIPS = 4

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
  worlds.length = 0
})

it('keeps the best three by what they do in new worlds', async () => {
  let heroes: Hero[] = []
  for (const [i, points] of [500, 900, 100, 700, 300].entries()) {
    const trial = await tryOut(champion(i + 1, points), heroes, nextSeed)
    heroes = trial.heroes
  }
  expect(HEROES).toBe(3)
  expect(generations(heroes)).toEqual([2, 4, 1])
  expect(heroes.map(averageOf)).toEqual(
    [900, 700, 500].map((points) => ALL_SHIPS * points)
  )
})

it('says what the champion made in this trial, also when it is no hero', async () => {
  const good = [1, 2, 3].map((generation) => ({
    champion: champion(generation, 900),
    points: 900 * TRIAL_FLIGHTS,
    flights: TRIAL_FLIGHTS,
  }))
  const { heroes, average } = await tryOut(champion(4, 200), good, nextSeed)
  expect(average).toBe(ALL_SHIPS * 200)
  expect(generations(heroes)).not.toContain(4)
})

it('tries the hero with the fewest flights again, in the same worlds', async () => {
  const first = await tryOut(champion(1, 500), [], nextSeed)
  worlds.length = 0
  // Its first trial was lucky.
  skill.set(1, 100)
  const { heroes } = await tryOut(champion(2, 400), first.heroes, nextSeed)
  expect(generations(heroes)).toEqual([2, 1])
  expect(heroes.map((hero) => hero.flights)).toEqual([
    TRIAL_FLIGHTS,
    2 * TRIAL_FLIGHTS,
  ])
  expect(averageOf(heroes[1] as Hero)).toBe(ALL_SHIPS * 300)

  expect(worlds.length).toBeGreaterThan(1)
  expect(new Set(worlds.map(([, seed]) => seed)).size).toBe(worlds.length)
  for (const [pilots] of worlds) expect(pilots).toEqual([2, 1])
})

it('has each champion only once, and tries it again', async () => {
  const same = champion(1, 500)
  const once = await tryOut(same, [], nextSeed)
  skill.set(1, 300)
  const twice = await tryOut(same, once.heroes, nextSeed)
  expect(twice).toEqual({
    heroes: [
      {
        champion: same,
        points: 800 * TRIAL_FLIGHTS,
        flights: 2 * TRIAL_FLIGHTS,
      },
    ],
    average: ALL_SHIPS * 300,
  })
})
