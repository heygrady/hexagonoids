// @vitest-environment node
import type { EvolutionCheckpoint } from '@neat-evolution/evolution-session'
import { beforeEach, expect, it, vi } from 'vite-plus/test'

const storage = vi.hoisted(() => ({
  saved: new Map<string, ArrayBuffer>(),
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
    set: async (key: string, value: ArrayBuffer) => open().set(key, value),
    clear: async () => open().clear(),
    keys: async () => [...open().keys()],
    delMany: async (keys: string[]) => {
      for (const key of keys) open().delete(key)
    },
  }
})

import {
  clearPopulations,
  loadPopulation,
  savePopulation,
} from '../../src/components/hexagonoids/training/savedPopulations'

const population = {
  generation: 12,
  seed: 'π'.repeat(10_000),
} as EvolutionCheckpoint

beforeEach(() => {
  storage.saved.clear()
  storage.blocked = false
})

it('gives back what was saved for a goal, and packs it', async () => {
  await savePopulation('miner', population)
  expect(await loadPopulation('miner')).toEqual(population)
  expect(await loadPopulation('hunter')).toBeUndefined()
  const [bytes] = storage.saved.values()
  expect(bytes?.byteLength).toBeLessThan(1000)
})

it('ignores what it cannot read', async () => {
  await savePopulation('miner', population)
  const [key = ''] = storage.saved.keys()
  storage.saved.set(key, new TextEncoder().encode('no gzip').buffer)
  expect(await loadPopulation('miner')).toBeUndefined()
})

it('drops what an older version saved', async () => {
  await savePopulation('miner', population)
  const [[key = '', bytes] = []] = storage.saved
  if (bytes === undefined) throw new Error('Nothing was saved')
  storage.saved.set('miner-1', bytes)
  storage.saved.set('hunter-1', bytes)

  expect(await loadPopulation('hunter')).toBeUndefined()
  expect([...storage.saved.keys()]).toEqual([key])
  expect(await loadPopulation('miner')).toEqual(population)
})

it('clears all of them', async () => {
  await savePopulation('miner', population)
  await savePopulation('hunter', population)
  await clearPopulations()
  expect(await loadPopulation('miner')).toBeUndefined()
  expect(await loadPopulation('hunter')).toBeUndefined()
})

it('goes on without storage', async () => {
  storage.blocked = true
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  await savePopulation('miner', population)
  expect(warn).toHaveBeenCalledOnce()
  await clearPopulations()
  expect(await loadPopulation('miner')).toBeUndefined()
})
