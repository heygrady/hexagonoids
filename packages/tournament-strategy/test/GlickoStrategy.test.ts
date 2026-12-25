import type { AnyGenome, GenomeEntry } from '@neat-evolution/core'
import { createRNG } from '@neat-evolution/utils'
import { describe, expect, test, vi } from 'vite-plus/test'
import { GlickoStrategy } from '../src/GlickoStrategy.js'
import { createTestContext } from './createTestContext.js'

describe('GlickoStrategy', () => {
  const scores = createRNG('scores')
  const mockContext = createTestContext({
    alone: () => scores.gen(),
    match: (entries) => entries.map(() => scores.gen()),
  })

  const mockGenomes: Array<GenomeEntry<AnyGenome<any>>> = Array.from(
    { length: 20 },
    (_, i) => [0, i, {} as unknown as AnyGenome<any>]
  )

  test('should yield FitnessData for each genome entry', async () => {
    const strategy = new GlickoStrategy()
    const fitnessData = []
    for await (const data of strategy.evaluate(mockContext, mockGenomes)) {
      fitnessData.push(data)
    }
    expect(fitnessData.length).toBe(mockGenomes.length)
    for (const data of fitnessData) {
      expect(data).toHaveLength(3)
      expect(typeof data[0]).toBe('number')
      expect(typeof data[1]).toBe('number')
      expect(typeof data[2]).toBe('number')
    }
  })

  test('should update hall of fame', async () => {
    const onHeroesUpdated = vi.fn()
    const strategy = new GlickoStrategy({ onHeroesUpdated })

    for await (const _ of strategy.evaluate(mockContext, mockGenomes)) {
      // consume the async generator
    }

    expect(onHeroesUpdated).toHaveBeenCalled()
  })

  test('should handle a larger population efficiently', async () => {
    const largeMockGenomes: Array<GenomeEntry<AnyGenome<any>>> = Array.from(
      { length: 100 },
      (_, i) => [i % 10, i, {} as unknown as AnyGenome<any>]
    )
    const strategy = new GlickoStrategy()
    const start = performance.now()
    for await (const _ of strategy.evaluate(mockContext, largeMockGenomes)) {
      // consume the async generator
    }
    const end = performance.now()
    expect(end - start).toBeLessThan(1000) // Should be fast enough
  })

  test('should use initial heroes', async () => {
    const initialHeroes: Array<
      [GenomeEntry<AnyGenome<any>>, { rating: number; rd: number; vol: number }]
    > = [
      [
        [100, 100, {} as unknown as AnyGenome<any>],
        { rating: 2000, rd: 50, vol: 0.06 },
      ],
    ]
    const strategy = new GlickoStrategy({ initialHeroes })
    const fitnessData = []
    for await (const data of strategy.evaluate(mockContext, mockGenomes)) {
      fitnessData.push(data)
    }
    expect(fitnessData.length).toBe(mockGenomes.length)
  })

  test('should create heroes with mangled IDs', async () => {
    const onHeroesUpdated = vi.fn()
    const strategy = new GlickoStrategy({
      onHeroesUpdated,
      heroPoolRatio: 0.5,
    })
    const genomes: Array<GenomeEntry<AnyGenome<any>>> = [
      [0, 0, {} as unknown as AnyGenome<any>],
      [0, 1, {} as unknown as AnyGenome<any>],
      [0, 2, {} as unknown as AnyGenome<any>],
      [0, 3, {} as unknown as AnyGenome<any>],
    ]
    for await (const _ of strategy.evaluate(mockContext, genomes)) {
      // consume the async generator
    }
    expect(onHeroesUpdated).toHaveBeenCalled()
    const heroes = onHeroesUpdated.mock.calls[0]![0]
    expect(heroes.length).toBeGreaterThan(0)

    // Heroes should have mangled IDs (species index >= 100_000)
    for (const [entry] of heroes) {
      expect(entry[0]).toBeGreaterThanOrEqual(100_000)
    }
  })

  describe('one run', () => {
    // A genome that says who it is, so that a match has a fixed result.
    const createGeneration = (number: number) =>
      Array.from(
        { length: 9 }, // odd, so each round needs a filler
        (_, i): GenomeEntry<AnyGenome<any>> => [
          i % 3,
          i,
          { id: number * 100 + i } as unknown as AnyGenome<any>,
        ]
      )
    const idOf = ([, , genome]: GenomeEntry<AnyGenome<any>>) =>
      (genome as unknown as { id: number }).id

    const run = async (
      strategy: GlickoStrategy,
      generations: number[]
    ): Promise<number[][]> => {
      const all: number[][] = []
      for (const number of generations) {
        const context = createTestContext(
          {
            alone: (entry, seed) => createRNG(`${seed}:${idOf(entry)}`).gen(),
            match: (entries, seed) =>
              entries.map((entry) => createRNG(`${seed}:${idOf(entry)}`).gen()),
          },
          `generation ${number}`
        )
        const fitness: number[] = []
        for await (const data of strategy.evaluate(
          context,
          createGeneration(number)
        )) {
          fitness.push(data[2])
        }
        all.push(fitness)
      }
      return all
    }
    const create = () =>
      new GlickoStrategy({ individualSeeding: true, heroPoolRatio: 0.5 })

    test('gives the same fitness for the same seeds', async () => {
      const generations = [1, 2, 3]
      expect(await run(create(), generations)).toEqual(
        await run(create(), generations)
      )
    })

    test('goes on from a saved state as if it never stopped', async () => {
      const whole = await run(create(), [1, 2, 3, 4])

      const first = create()
      await run(first, [1, 2])
      const saved = JSON.parse(
        JSON.stringify(first.save((genome) => genome))
      ) as unknown
      const second = create()
      second.restore(saved, (genome) => genome as AnyGenome)

      expect(await run(second, [3, 4])).toEqual(whole.slice(2))
      // Without the heroes, the scores are others.
      expect(await run(create(), [3, 4])).not.toEqual(whole.slice(2))
    })

    test('forgets a generation that came after the saved state', async () => {
      const strategy = create()
      await run(strategy, [1, 2])
      const saved = strategy.save((genome) => genome)
      const [third] = await run(strategy, [3])
      strategy.restore(saved, (genome) => genome as AnyGenome)

      expect(strategy.save((genome) => genome)).toEqual(saved)
      expect(await run(strategy, [3])).toEqual([third])
    })

    test('saves each hero once', async () => {
      const strategy = create()
      await run(strategy, [1, 2])
      const saveGenome = vi.fn((genome: AnyGenome) => genome)
      strategy.save(saveGenome)
      strategy.save(saveGenome)
      expect(saveGenome).toHaveBeenCalledTimes(2)
    })
  })
})
