import type { Champion, Generation } from '@neat-evolution/evolution-session'
import { afterEach, beforeEach, expect, it, vi } from 'vite-plus/test'

type OnGeneration = (name: string, generation: Generation) => void

/** Stands for the workers. A population runs from `evolve` until `stop` or `close`, as the real ones do. */
const fake = vi.hoisted(() => ({
  running: new Map<string, (reason: string) => void>(),
  closed: 0,
  report: undefined as unknown,
}))
vi.mock('../../src/components/hexagonoids/training/startPopulations', () => ({
  startPopulations: (onGeneration: unknown) => {
    fake.report = onGeneration
    const stop = async (name: string) => {
      fake.running.get(name)?.('stopped')
      fake.running.delete(name)
    }
    return {
      evolve: (name: string) =>
        new Promise((resolve) => fake.running.set(name, resolve)),
      stop,
      close: async () => {
        fake.closed++
        await Promise.all([...fake.running.keys()].map(stop))
      },
    }
  },
}))

import { trainArenaPilots } from '../../src/components/hexagonoids/training/trainArenaPilots'

const ALL = ['hunter:NEAT', 'miner:NEAT', 'generalist:NEAT']
const running = () => [...fake.running.keys()]

const setHidden = async (hidden: boolean) => {
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(hidden)
  document.dispatchEvent(new Event('visibilitychange'))
  await new Promise((resolve) => setTimeout(resolve))
}

beforeEach(() => {
  fake.running.clear()
  fake.closed = 0
})
afterEach(() => vi.restoreAllMocks())

it('trains the three populations until it is ended', async () => {
  const end = trainArenaPilots(() => {})
  expect(running()).toEqual(ALL)

  end()
  await setHidden(true)
  await setHidden(false)
  expect(running()).toEqual([])
  expect(fake.closed).toBe(1)
})

it('rests while the page is hidden', async () => {
  const end = trainArenaPilots(() => {})
  await setHidden(true)
  expect(running()).toEqual([])
  await setHidden(false)
  expect(running()).toEqual(ALL)
  // The workers, and what the populations have learned, are still there.
  expect(fake.closed).toBe(0)
  end()
})

it('can end while the page is hidden', async () => {
  const end = trainArenaPilots(() => {})
  await setHidden(true)
  end()
  await setHidden(false)
  expect(running()).toEqual([])
  expect(fake.closed).toBe(1)
})

it('gives the best network of the newest generation, and not of the whole run', () => {
  const onChampion = vi.fn()
  const end = trainArenaPilots(onChampion)
  const champion = { fitness: 1 } as Champion
  const best = { fitness: 2 } as Champion
  const generation = { number: 7, champion, best, species: 1, elapsedMs: 0 }
  ;(fake.report as OnGeneration)('miner:NEAT', generation)
  expect(onChampion).toHaveBeenCalledExactlyOnceWith('miner', champion)
  end()
})
