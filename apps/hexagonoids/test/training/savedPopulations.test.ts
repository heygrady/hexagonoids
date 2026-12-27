// @vitest-environment node
import type {
  Champion,
  EvolutionCheckpoint,
} from '@neat-evolution/evolution-session'
import { beforeEach, expect, it, vi } from 'vite-plus/test'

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
    set: async (key: string, value: unknown) => open().set(key, value),
    setMany: async (entries: Array<[string, unknown]>) => {
      for (const [key, value] of entries) open().set(key, value)
    },
    clear: async () => open().clear(),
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
  clearPopulations,
  loadHeroes,
  loadNewest,
  loadPopulation,
  saveHeroes,
  savePopulation,
} from '../../src/components/hexagonoids/training/savedPopulations'

const champion = { algorithm: 'neat', genome: {} } as unknown as Champion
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
  await savePopulation('miner', population, [])
  expect(await loadPopulation('miner')).toEqual(population)
  expect(await loadPopulation('hunter')).toBeUndefined()
  const [bytes] = storage.saved.values()
  expect(Reflect.get(bytes ?? {}, 'byteLength')).toBeLessThan(1000)
})

it('gives the newest pilot and the last averages without the whole population', async () => {
  await savePopulation('miner', population, [3, 2, 1])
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
  await savePopulation('miner', population, [])
  const [key = ''] = storage.saved.keys()
  storage.saved.set(key, new TextEncoder().encode('no gzip').buffer)
  expect(await loadPopulation('miner')).toBeUndefined()

  const old = { champion: unreadable, points: 1, flights: 1 }
  await saveHeroes('miner', [old, { ...old, champion }])
  expect(await loadHeroes('miner')).toEqual([{ ...old, champion }])
  await savePopulation('miner', { ...population, champion: unreadable }, [])
  expect(await loadNewest('miner')).toBeUndefined()
})

it('drops what an older version saved', async () => {
  await savePopulation('miner', population, [])
  await saveHeroes('miner', [{ champion, points: 1, flights: 1 }])
  const saved = [...storage.saved]
  expect(saved).toHaveLength(3)
  for (const [key, value] of saved) {
    storage.saved.set(key.replace(/\d+$/, '1'), value)
  }

  expect(await loadPopulation('hunter')).toBeUndefined()
  expect([...storage.saved]).toEqual(saved)
  expect(await loadPopulation('miner')).toEqual(population)
})

it('clears all of them', async () => {
  await savePopulation('miner', population, [])
  await savePopulation('hunter', population, [])
  await saveHeroes('hunter', [{ champion, points: 1, flights: 1 }])
  await clearPopulations()
  expect(storage.saved.size).toBe(0)
})

it('goes on without storage', async () => {
  storage.blocked = true
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  await savePopulation('miner', population, [])
  expect(warn).toHaveBeenCalledOnce()
  await clearPopulations()
  expect(await loadPopulation('miner')).toBeUndefined()
  expect(await loadNewest('miner')).toBeUndefined()
  expect(await loadHeroes('miner')).toEqual([])
})
