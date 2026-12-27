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

import { tryOut } from '../../src/components/hexagonoids/training/trial'

/** An opponent has four ships, and each of them is a flight. */
const ALL_SHIPS = 4

const champion = (generation: number, points: number) => {
  skill.set(generation, points)
  // The training score is luck, and must not count.
  return { algorithm: 'neat', generation, fitness: 1e6 } as Champion
}
let seeds = 0
const nextSeed = () => `seed-${seeds++}`

beforeEach(() => {
  skill.clear()
  worlds.length = 0
})

it('says what a champion makes with all of its ships, on average', async () => {
  expect(await tryOut(champion(4, 200), nextSeed)).toBe(ALL_SHIPS * 200)
  expect(await tryOut(champion(5, 0), nextSeed)).toBe(0)
})

it('lets it fly in several worlds, each of them new', async () => {
  await tryOut(champion(1, 500), nextSeed)
  expect(worlds.length).toBeGreaterThan(1)
  expect(new Set(worlds.map(([, seed]) => seed)).size).toBe(worlds.length)
  for (const [pilots] of worlds) expect(pilots).toEqual([1])
})
