// @vitest-environment node
import type {
  Champion,
  EvolutionCheckpoint,
} from '@neat-evolution/evolution-session'
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test'

const storage = vi.hoisted(() => ({
  saved: new Map<string, unknown>(),
  blocked: false,
  full: false,
}))
vi.mock('idb-keyval', () => {
  const open = () => {
    if (storage.blocked) throw new DOMException('Access is denied')
    return storage.saved
  }
  return {
    createStore: () => ({}),
    get: async (key: string) => open().get(key),
    setMany: async (entries: Array<[string, unknown]>) => {
      if (storage.full) throw new DOMException('Full', 'QuotaExceededError')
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

import {
  loadCrew,
  loadNewest,
  loadPopulation,
  resetPopulations,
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
  storage.full = false
  vi.useRealTimers()
  vi.restoreAllMocks()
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

it('round-trips optional optimizerState alongside newest metadata', async () => {
  const optimizerState = {
    type: 'snes' as const,
    dim: 2,
    step: 4,
    mean: [0.1, -0.2],
    best: [0.1, -0.2],
    bestFitness: 42,
    sigma: [0.15, 0.15],
    meanRate: 1,
    sigmaRate: 0.2,
    minSigma: 1e-4,
    maxSigma: 2,
  }
  await savePopulation('hunter', population, {
    averages: [10],
    optimizerState,
  })
  expect(await loadNewest('hunter')).toEqual({
    champion,
    averages: [10],
    optimizerState,
  })

  // Monotonically advancing SNES generations update in place without putting the population aside.
  const nextChampion = { ...champion, generation: 13 }
  const nextOptimizerState = { ...optimizerState, step: 5, sigma: [0.12, 0.14] }
  await savePopulation(
    'hunter',
    { ...population, generation: 13, champion: nextChampion },
    { averages: [11], optimizerState: nextOptimizerState }
  )
  expect(await loadNewest('hunter')).toEqual({
    champion: nextChampion,
    averages: [11],
    optimizerState: nextOptimizerState,
  })
  expect(keys().filter((key) => key.startsWith('kept-'))).toHaveLength(0)
})

it('ignores what it cannot read', async () => {
  await savePopulation('miner', population, { averages: [] })
  const [key = ''] = storage.saved.keys()
  storage.saved.set(key, new TextEncoder().encode('no gzip').buffer)
  expect(await loadPopulation('miner')).toBeUndefined()

  await savePopulation(
    'miner',
    { ...population, champion: unreadable },
    { averages: [] }
  )
  expect(await loadNewest('miner')).toBeUndefined()
})

/** What is saved now, by its key. */
const keys = () => [...storage.saved.keys()].sort()
describe('a colony', () => {
  it('has the pilots of Home with its goal, until it has learned something', async () => {
    await savePopulation('hunter', population, { averages: [5] })
    const saved = keys()

    expect(await loadPopulation('rust')).toEqual(population)
    expect(await loadNewest('rust')).toEqual({
      champion,
      averages: [5],
      origin: { goal: 'hunter', generations: 12 },
    })
    // Pale mines, and there are no miners on Home.
    expect(await loadPopulation('pale')).toBeUndefined()
    expect(await loadNewest('pale')).toBeUndefined()
    // Looking at them saves nothing.
    expect(keys()).toEqual(saved)
  })

  it('goes on alone from there, and leaves the pilots of Home as they were', async () => {
    await savePopulation('hunter', population, { averages: [5] })
    const origin = { goal: 'hunter', generations: 12 } as const
    const newer = { ...champion, generation: 13 }
    await savePopulation(
      'rust',
      { ...population, generation: 13, champion: newer },
      { averages: [6], origin }
    )
    expect(await loadNewest('rust')).toEqual({
      champion: newer,
      averages: [6],
      origin,
    })
    expect(await loadPopulation('rust')).toMatchObject({ generation: 13 })
    expect(await loadPopulation('hunter')).toEqual(population)
    // Another colony with that goal still begins with those of Home.
    expect(await loadPopulation('ultima')).toEqual(population)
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
  const crew = await loadCrew('rust')
  expect(crew.map(({ fitness }) => fitness)).toEqual([9, 8, 7, 6, 5, 4, 3, 2])
  expect(crew[0]?.genome.factoryOptions).toEqual({ fitness: 9 })
  expect(crew[0]?.generation).toBe(12)

  expect(await loadCrew('pale')).toEqual([])
  await savePopulation('miner', population, { averages: [] })
  expect(await loadCrew('pale')).toEqual([])
})

/** What was saved before, by its key. Nothing may ever remove any of it. */
const expectAll = (before: ReadonlyMap<string, unknown>) => {
  for (const [key, value] of before) expect(storage.saved.get(key)).toBe(value)
}

it('puts a population aside before a younger one takes its place', async () => {
  await savePopulation('miner', population, { averages: [7] })
  const [first] = keys().map((key) => storage.saved.get(key))
  const young = {
    ...population,
    generation: 1,
    champion: { ...champion, generation: 1 },
  }
  await savePopulation('miner', young, { averages: [] })
  expect(await loadPopulation('miner')).toEqual(young)
  const kept = keys().filter((key) => key.startsWith('kept-'))
  expect(kept).toHaveLength(2)
  expect(kept.map((key) => storage.saved.get(key))).toContain(first)
  // What follows is saved as ever.
  await savePopulation('miner', young, { averages: [] })
  expect(keys()).toHaveLength(4)
})

describe('a reset', () => {
  /** Pilots of Home, of two worlds, and what an earlier build has left. */
  async function fill() {
    storage.saved.set('heroes-miner-3', ['a hero'])
    storage.saved.set('newest-rust-2', 'another version')
    await savePopulation('miner', population, { averages: [1] })
    await savePopulation('pale', population, { averages: [2] })
    await savePopulation('rust', population, { averages: [3] })
  }

  it('lets the pilots of Home and of all worlds start from nothing', async () => {
    await fill()
    await resetPopulations()
    for (const id of ['miner', 'pale', 'rust', 'brim'] as const) {
      expect(await loadNewest(id)).toBeUndefined()
      expect(await loadPopulation(id)).toBeUndefined()
      expect(await loadCrew(id)).toEqual([])
    }
  })

  it('keeps all of them, also after the next resets', async () => {
    vi.useFakeTimers({ now: Date.UTC(2026, 11, 26) })
    await fill()
    const before = new Map(storage.saved)
    await resetPopulations()
    const kept = new Map(storage.saved)
    expect(new Set(kept.values())).toEqual(new Set(before.values()))
    expect(kept.has('heroes-miner-3')).toBe(true)

    vi.advanceTimersByTime(1000)
    await savePopulation('miner', population, { averages: [9] })
    await resetPopulations()
    await resetPopulations()
    expectAll(kept)
    expect(keys()).toHaveLength(kept.size + 2)

    // With their old names, those from before fly again.
    const name = 'kept-2026-12-26T00:00:00.000Z-'
    for (const [key, value] of kept) {
      if (key.startsWith(name)) {
        storage.saved.set(key.slice(name.length), value)
      }
    }
    expect(await loadPopulation('miner')).toEqual(population)
    expect(await loadNewest('rust')).toMatchObject({ averages: [3] })
  })

  it('changes nothing when there is no room, or no storage', async () => {
    const warn = vi.spyOn(console, 'warn').mockReturnValue()
    await fill()
    const before = new Map(storage.saved)
    storage.full = true
    await resetPopulations()
    expect(storage.saved).toEqual(before)
    storage.blocked = true
    await resetPopulations()
    expect(warn).toHaveBeenCalledTimes(2)
  })
})
