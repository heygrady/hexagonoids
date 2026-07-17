import type { EvaluationSchedulerContext } from '@neat-evolution/evaluation-schedule'
import type { AnyGenome, GenomeEntry } from '@neat-evolution/evaluator'
import { describe, expect, test, vi } from 'vitest'
import { GlickoStrategy } from '../src/GlickoStrategy.js'

describe('GlickoStrategy', () => {
  const mockContext: EvaluationSchedulerContext<AnyGenome<any>> = {
    evaluateIndependent: vi.fn(
      async (entry: GenomeEntry<AnyGenome<any>>, _seed?: string) => ({
        speciesIndex: entry[0],
        organismIndex: entry[1],
        fitness: Math.random(),
      })
    ),
    evaluateIndependentBatch: vi.fn(
      async (entries: Array<GenomeEntry<AnyGenome<any>>>, _seed?: string) =>
        entries.map((entry) => ({
          speciesIndex: entry[0],
          organismIndex: entry[1],
          fitness: Math.random(),
        }))
    ),
    evaluateGroup: vi.fn(
      async (entries: Array<GenomeEntry<AnyGenome<any>>>, _seed?: string) => {
        return entries.map((entry) => ({
          speciesIndex: entry[0],
          organismIndex: entry[1],
          fitness: Math.random(),
        }))
      }
    ),
    dispatch: vi.fn(),
    request: vi.fn(),
    broadcast: vi.fn(),
    addActionHandler: vi.fn(),
    removeActionHandler: vi.fn(),
  } as unknown as EvaluationSchedulerContext<AnyGenome<any>>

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
})
