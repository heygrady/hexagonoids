// @vitest-environment node
import type {
  Champion,
  EvolutionCheckpoint,
} from '@neat-evolution/evolution-session'
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test'

const storage = vi.hoisted(() => ({
  saved: new Map<string, unknown>(),
  blocked: false,
}))
vi.mock('idb-keyval', () => {
  const open = () => {
    if (storage.blocked) throw new DOMException('Access is denied')
    return storage.saved
  }
  return {
    createStore: () => ({}),
    get: async (key: string) => open().get(key),
    getMany: async (keys: string[]) => keys.map((key) => open().get(key)),
    set: async (key: string, value: unknown) => open().set(key, value),
    setMany: async (entries: Array<[string, unknown]>) => {
      for (const [key, value] of entries) open().set(key, value)
    },
    keys: async () => [...open().keys()],
    delMany: async (keys: string[]) => {
      for (const key of keys) open().delete(key)
    },
  }
})

vi.mock('@neat-evolution/evolution-session', () => ({
  championExecutor: (_algorithm: unknown, { genome }: Champion) => {
    if (genome === undefined) throw new Error('Another version')
    return genome
  },
}))

import type { Hero } from '../../src/components/hexagonoids/training/heroes'
import {
  clearWorlds,
  loadCrew,
  loadHeroes,
  loadNewest,
  loadPopulation,
  saveHeroes,
  savePopulation,
} from '../../src/components/hexagonoids/training/savedPopulations'

const champion = {
  algorithm: 'neat',
  generation: 12,
  genome: {},
} as unknown as Champion
/** What a champion of another neat-js looks like here. */
const unreadable = { algorithm: 'neat' } as Champion
const population = {
  generation: 12,
  champion,
  seed: 'π'.repeat(10_000),
} as EvolutionCheckpoint

beforeEach(() => {
  storage.saved.clear()
  storage.blocked = false
})

it('gives back what was saved for a goal, and packs it', async () => {
  await savePopulation('miner', population, { averages: [] })
  expect(await loadPopulation('miner')).toEqual(population)
  expect(await loadPopulation('hunter')).toBeUndefined()
  const [bytes] = storage.saved.values()
  expect(Reflect.get(bytes ?? {}, 'byteLength')).toBeLessThan(1000)
})

it('gives the newest pilot and the last averages without the whole population', async () => {
  await savePopulation('miner', population, { averages: [3, 2, 1] })
  expect(await loadNewest('miner')).toEqual({
    champion,
    averages: [3, 2, 1],
  })
  expect(await loadNewest('hunter')).toBeUndefined()
})

it('gives back the heroes for a goal', async () => {
  const heroes: Hero[] = [{ champion, points: 6400, flights: 64 }]
  expect(await loadHeroes('miner')).toEqual([])
  await saveHeroes('miner', heroes)
  expect(await loadHeroes('miner')).toEqual(heroes)
  expect(await loadHeroes('hunter')).toEqual([])
})

it('ignores what it cannot read', async () => {
  await savePopulation('miner', population, { averages: [] })
  const [key = ''] = storage.saved.keys()
  storage.saved.set(key, new TextEncoder().encode('no gzip').buffer)
  expect(await loadPopulation('miner')).toBeUndefined()

  const old = { champion: unreadable, points: 1, flights: 1 }
  await saveHeroes('miner', [old, { ...old, champion }])
  expect(await loadHeroes('miner')).toEqual([{ ...old, champion }])
  await savePopulation(
    'miner',
    { ...population, champion: unreadable },
    { averages: [] }
  )
  expect(await loadNewest('miner')).toBeUndefined()
})

/** What is saved now, by its key. */
const keys = () => [...storage.saved.keys()].sort()
/** As if another version had saved everything. */
const makeOld = () => {
  const all = new Map(storage.saved)
  storage.saved.clear()
  for (const [key, value] of all) {
    storage.saved.set(key.replace(/\d+$/, '1'), value)
  }
}

describe('a colony', () => {
  it('has the pilots of Earth with its goal, until it has learned something', async () => {
    const heroes: Hero[] = [{ champion, points: 1, flights: 1 }]
    await savePopulation('hunter', population, { averages: [5] })
    await saveHeroes('hunter', heroes)
    const saved = keys()

    expect(await loadPopulation('mars')).toEqual(population)
    expect(await loadHeroes('mars')).toEqual(heroes)
    expect(await loadNewest('mars')).toEqual({
      champion,
      averages: [5],
      origin: { goal: 'hunter', generations: 12 },
    })
    // The Moon mines, and there are no miners on Earth.
    expect(await loadPopulation('moon')).toBeUndefined()
    expect(await loadNewest('moon')).toBeUndefined()
    // Looking at them saves nothing.
    expect(keys()).toEqual(saved)
  })

  it('goes on alone from there, and leaves the pilots of Earth as they were', async () => {
    await savePopulation('hunter', population, { averages: [5] })
    const origin = { goal: 'hunter', generations: 12 } as const
    const newer = { ...champion, generation: 13 }
    await savePopulation(
      'mars',
      { ...population, generation: 13, champion: newer },
      { averages: [6], origin }
    )
    expect(await loadNewest('mars')).toEqual({
      champion: newer,
      averages: [6],
      origin,
    })
    expect(await loadPopulation('mars')).toMatchObject({ generation: 13 })
    expect(await loadPopulation('hunter')).toEqual(population)
    // Another colony with that goal still begins with those of Earth.
    expect(await loadPopulation('pluto')).toEqual(population)
  })
})

it('reads several networks of a population, the best first', async () => {
  const organism = (fitness: number | null) => ({
    genome: { fitness },
    organismState: { fitness },
  })
  const organisms = [3, 9, null, 1, 8, 2, 7, 4, 6, 5].map(organism)
  const crewed = {
    ...population,
    population: { factoryOptions: { species: [[0, { organisms }]] } },
  } as unknown as EvolutionCheckpoint
  await savePopulation('hunter', crewed, { averages: [] })
  const crew = await loadCrew('mars')
  expect(crew.map(({ fitness }) => fitness)).toEqual([9, 8, 7, 6, 5, 4, 3, 2])
  expect(crew[0]?.genome.factoryOptions).toEqual({ fitness: 9 })
  expect(crew[0]?.generation).toBe(12)

  expect(await loadCrew('moon')).toEqual([])
  await savePopulation('miner', population, { averages: [] })
  expect(await loadCrew('moon')).toEqual([])
})

it('drops the colonies that an older version saved, and never the pilots of Earth', async () => {
  await savePopulation('miner', population, { averages: [] })
  await saveHeroes('miner', [{ champion, points: 1, flights: 1 }])
  await savePopulation('moon', population, { averages: [] })
  await saveHeroes('moon', [{ champion, points: 1, flights: 1 }])
  expect(keys()).toHaveLength(6)
  makeOld()

  // They could press other keys now, so they do not fly.
  expect(await loadPopulation('moon')).toBeUndefined()
  expect(await loadPopulation('miner')).toBeUndefined()
  expect(keys()).toEqual(['heroes-miner-1', 'miner-1', 'newest-miner-1'])
})

it('puts a population of Earth aside before a younger one takes its place', async () => {
  await savePopulation('miner', population, { averages: [7] })
  await saveHeroes('miner', [{ champion, points: 1, flights: 1 }])
  const [first] = keys().map((key) => storage.saved.get(key))
  const young = {
    ...population,
    generation: 1,
    champion: { ...champion, generation: 1 },
  }
  await savePopulation('miner', young, { averages: [] })
  expect(await loadPopulation('miner')).toEqual(young)
  const kept = keys().filter((key) => key.startsWith('kept-12-'))
  expect(kept).toHaveLength(3)
  expect(kept.map((key) => storage.saved.get(key))).toContain(first)
  // Nothing removes them, and what follows is saved as ever.
  await savePopulation('miner', young, { averages: [] })
  await clearWorlds()
  expect(keys()).toEqual(expect.arrayContaining(kept))
  expect(keys()).toHaveLength(6)
})

it('clears the colonies, and not the pilots of Earth', async () => {
  await savePopulation('miner', population, { averages: [] })
  const saved = keys()
  await savePopulation('moon', population, { averages: [] })
  await savePopulation('mars', population, { averages: [] })
  await saveHeroes('mars', [{ champion, points: 1, flights: 1 }])
  await clearWorlds()
  expect(keys()).toEqual(saved)
  // Without storage there is nothing to clear.
  storage.blocked = true
  await clearWorlds()
})
