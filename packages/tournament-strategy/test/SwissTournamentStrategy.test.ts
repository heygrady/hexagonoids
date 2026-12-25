import type {
  FitnessData,
  GenomeEntries,
  GenomeEntry,
} from '@neat-evolution/core'
import { beforeEach, describe, expect, test, vi } from 'vite-plus/test'

import { SwissTournamentStrategy } from '../src/index.js'
import { createTestContext, firstWins } from './createTestContext.js'

describe('SwissTournamentStrategy', () => {
  let strategy: SwissTournamentStrategy<any>
  let mockContext: ReturnType<typeof createTestContext>
  let mockGenomeEntries: GenomeEntries<any>

  beforeEach(() => {
    strategy = new SwissTournamentStrategy()
    mockContext = createTestContext({ match: firstWins })
    mockGenomeEntries = [
      [1, 1, {}] as GenomeEntry<any>,
      [1, 2, {}] as GenomeEntry<any>,
      [2, 3, {}] as GenomeEntry<any>,
      [3, 4, {}] as GenomeEntry<any>,
    ]
  })

  test('should yield FitnessData for each genome entry', async () => {
    const yieldedFitnessData: FitnessData[] = []
    for await (const fitnessData of strategy.evaluate(
      mockContext,
      mockGenomeEntries
    )) {
      yieldedFitnessData.push(fitnessData)
    }

    expect(yieldedFitnessData).toHaveLength(
      Array.from(mockGenomeEntries).length
    )

    for (const data of yieldedFitnessData) {
      expect(data).toHaveLength(3) // [speciesIndex, organismIndex, fitness]
      expect(typeof data[0]).toBe('number') // speciesIndex
      expect(typeof data[1]).toBe('number') // organismIndex
      expect(typeof data[2]).toBe('number') // fitness
      expect(data[2]).toBeGreaterThanOrEqual(0)
      expect(data[2]).toBeLessThanOrEqual(1)
    }

    // Verify that matches were played
    expect(mockContext.evaluateGroup).toHaveBeenCalled()
  })

  test('should evaluate individually for seeding when option is enabled', async () => {
    const seedingStrategy = new SwissTournamentStrategy({
      individualSeeding: true,
    })

    const contextWithSeeding = createTestContext({
      alone: () => 0.5,
      match: firstWins,
    })

    const yieldedFitnessData: FitnessData[] = []
    for await (const fitnessData of seedingStrategy.evaluate(
      contextWithSeeding,
      mockGenomeEntries
    )) {
      yieldedFitnessData.push(fitnessData)
    }

    // Verify that each genome was evaluated on its own, all with one seed
    const calls = contextWithSeeding.evaluateIndependentBatch.mock.calls
    expect(calls.flatMap(([entries]) => entries)).toEqual([
      ...mockGenomeEntries,
    ])
    expect(new Set(calls.flatMap(([, seeds]) => seeds)).size).toBe(1)

    // Verify results were returned for all genomes
    expect(yieldedFitnessData).toHaveLength([...mockGenomeEntries].length)
  })

  test('uses default weighted scoring to combine all components', async () => {
    const strategy = new SwissTournamentStrategy({
      rounds: 2,
      individualSeeding: true,
    })

    // All genomes get the same seed score, and the first player always wins
    const contextWithSeeding = createTestContext({
      alone: () => 0.5,
      match: firstWins,
    })

    const entries: Array<GenomeEntry<any>> = [
      [0, 0, {}],
      [0, 1, {}],
      [0, 2, {}],
      [0, 3, {}],
    ]

    const results: FitnessData[] = []
    for await (const fitness of strategy.evaluate(
      contextWithSeeding,
      entries
    )) {
      results.push(fitness)
    }

    // All results should be in [0, 1] range
    for (const [, , fitness] of results) {
      expect(fitness).toBeGreaterThanOrEqual(0)
      expect(fitness).toBeLessThanOrEqual(1)
    }

    // Verify some variation in fitness (not all identical)
    const fitnessValues = results.map((r) => r[2])
    const uniqueValues = new Set(fitnessValues)
    expect(uniqueValues.size).toBeGreaterThan(1)
  })

  test('accepts custom fitness calculator', async () => {
    // Custom calculator that only uses tournament score
    const customCalculator = vi.fn((components) => {
      return components.tournamentScore
    })

    const strategy = new SwissTournamentStrategy({
      rounds: 2,
      fitnessCalculator: customCalculator,
    })

    const results: FitnessData[] = []
    for await (const fitness of strategy.evaluate(
      mockContext,
      mockGenomeEntries
    )) {
      results.push(fitness)
    }

    // Verify custom calculator was called
    expect(customCalculator).toHaveBeenCalled()

    // Verify fitness values are in valid range
    for (const [, , fitness] of results) {
      expect(fitness).toBeGreaterThanOrEqual(0)
      expect(fitness).toBeLessThanOrEqual(1)
    }
  })

  test('handles missing seed score gracefully when individualSeeding is false', async () => {
    const strategy = new SwissTournamentStrategy({
      rounds: 2,
      individualSeeding: false, // No seed score
    })

    const results: FitnessData[] = []
    for await (const fitness of strategy.evaluate(
      mockContext,
      mockGenomeEntries
    )) {
      results.push(fitness)
    }

    // Should complete without errors
    expect(results).toHaveLength([...mockGenomeEntries].length)

    // All fitness values should be valid
    for (const [, , fitness] of results) {
      expect(fitness).toBeGreaterThanOrEqual(0)
      expect(fitness).toBeLessThanOrEqual(1)
    }
  })
})
