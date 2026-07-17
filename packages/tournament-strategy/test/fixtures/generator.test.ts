import { writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import type { EvaluationSchedulerContext } from '@neat-evolution/evaluation-schedule'
import type { AnyGenome, GenomeEntry } from '@neat-evolution/evaluator'
import { expect, test, vi } from 'vitest'

import { toId } from '../../src/entities/toId.js'
import { GlickoStrategy } from '../../src/GlickoStrategy.js'

import type {
  GlickoEvaluationFixture,
  GlickoHeroData,
  GlickoResultData,
} from './types.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

/**
 * FIXTURE GENERATOR TESTS
 *
 * These tests are marked as .skip and generate JSON fixtures for unit tests.
 * To regenerate fixtures:
 * 1. Remove .skip from the test you want to run
 * 2. Run: yarn test test/fixtures/generator.test.ts
 * 3. Add .skip back after fixture is saved
 * 4. Commit the generated JSON file
 */

test.skip('generate fixture: 1 generation evaluation', async () => {
  const config = {
    matchPlayerSize: 2,
    rounds: 3,
    individualSeeding: true,
    heroPoolRatio: 0.3,
    minScore: -0.375,
    maxScore: 4.5,
    normalizationRanges: {
      environmentFitness: { min: -0.375, max: 4.5 },
      seedFitness: { min: -0.375, max: 4.5 },
      glickoRating: { min: 800, max: 3000 },
      conservativeRating: { min: 0, max: 2500 },
    },
  }

  const populationSize = 20
  const strategy = new GlickoStrategy(config)

  // Create deterministic mock context
  const mockContext = {
    evaluateIndependent: vi.fn(),
    evaluateIndependentBatch: vi.fn(
      async (entries: Array<GenomeEntry<AnyGenome<any>>>) =>
        entries.map((entry) => ({
          speciesIndex: entry[0],
          organismIndex: entry[1],
          fitness:
            (entry[1] / populationSize) * (config.maxScore - config.minScore) +
            config.minScore,
        }))
    ),
    evaluateGroup: vi.fn(
      async (entries: Array<GenomeEntry<AnyGenome<any>>>) => {
        if (entries.length === 2) {
          const [entryA, entryB] = entries
          if (entryA == null || entryB == null) return []

          const indexA = entryA[1]
          const indexB = entryB[1]

          const fitnessA = indexA > indexB ? 3 : indexA === indexB ? 1 : -0.25
          const fitnessB = indexB > indexA ? 3 : indexB === indexA ? 1 : -0.25

          return [
            {
              speciesIndex: entryA[0],
              organismIndex: entryA[1],
              fitness: fitnessA,
            },
            {
              speciesIndex: entryB[0],
              organismIndex: entryB[1],
              fitness: fitnessB,
            },
          ]
        }
        return entries.map((entry) => ({
          speciesIndex: entry[0],
          organismIndex: entry[1],
          fitness: 0,
        }))
      }
    ),
  } as unknown as EvaluationSchedulerContext<AnyGenome<any>>

  const genomes: Array<GenomeEntry<AnyGenome<any>>> = Array.from(
    { length: populationSize },
    (_, i): GenomeEntry<AnyGenome<any>> => [
      0,
      i,
      { id: i, neurons: [], connections: [] } as unknown as AnyGenome<any>,
    ]
  )

  let capturedHeroes: Array<[GenomeEntry<AnyGenome<any>>, any]> = []
  strategy.options.onHeroesUpdated = (newHeroes) => {
    capturedHeroes = newHeroes
  }

  // Run evaluation and capture results
  const results: GlickoResultData[] = []

  for await (const fitnessData of strategy.evaluate(mockContext, genomes)) {
    const [speciesIndex, organismIndex, fitness] = fitnessData
    const entryId = toId([speciesIndex, organismIndex, {}])

    // We can't access internal state directly, so we'll create placeholder data
    // In real usage, we'd instrument the code or use debug output
    results.push({
      entryId,
      speciesIndex,
      organismIndex,
      fitness,
      components: {
        seedScore: 0.5, // Placeholder - would need to capture from strategy
        environmentScore: 0.5,
        glickoScore: 0.5,
        conservativeScore: 0.4,
      },
      rawData: {
        glickoRating: 1500,
        glickoRd: 350,
        glickoVol: 0.06,
        environmentTotal: 0,
        environmentCount: 1,
      },
    })
  }

  const heroes: GlickoHeroData[] = capturedHeroes.map(
    ([entry, glickoData]) => ({
      generation: 1,
      entryId: toId(entry),
      rating: glickoData.rating,
      rd: glickoData.rd,
      vol: glickoData.vol,
    })
  )

  const fixture: GlickoEvaluationFixture = {
    timestamp: new Date().toISOString(),
    generation: 1,
    populationSize,
    config,
    results,
    heroes,
  }

  const fixturePath = join(__dirname, 'glicko-scoring-gen1.json')
  await writeFile(fixturePath, JSON.stringify(fixture, null, 2))

  console.log(`✅ Fixture saved to: ${fixturePath}`)
  expect(results.length).toBe(populationSize)
})

test.skip('generate fixture: 3 generation progression', async () => {
  const config = {
    matchPlayerSize: 2,
    rounds: 2,
    individualSeeding: true,
    heroPoolRatio: 0.3,
    minScore: -0.375,
    maxScore: 4.5,
    normalizationRanges: {
      environmentFitness: { min: -0.375, max: 4.5 },
      seedFitness: { min: -0.375, max: 4.5 },
      glickoRating: { min: 800, max: 3000 },
      conservativeRating: { min: 0, max: 2500 },
    },
  }

  const populationSize = 20
  const strategy = new GlickoStrategy(config)

  const mockContext = {
    evaluateIndependent: vi.fn(),
    evaluateIndependentBatch: vi.fn(
      async (entries: Array<GenomeEntry<AnyGenome<any>>>) =>
        entries.map((entry) => ({
          speciesIndex: entry[0],
          organismIndex: entry[1],
          fitness:
            (entry[1] / populationSize) * (config.maxScore - config.minScore) +
            config.minScore,
        }))
    ),
    evaluateGroup: vi.fn(
      async (entries: Array<GenomeEntry<AnyGenome<any>>>) => {
        if (entries.length === 2) {
          const [entryA, entryB] = entries
          if (entryA == null || entryB == null) return []

          const indexA = entryA[1]
          const indexB = entryB[1]

          const fitnessA = indexA > indexB ? 3 : indexA === indexB ? 1 : -0.25
          const fitnessB = indexB > indexA ? 3 : indexB === indexA ? 1 : -0.25

          return [
            {
              speciesIndex: entryA[0],
              organismIndex: entryA[1],
              fitness: fitnessA,
            },
            {
              speciesIndex: entryB[0],
              organismIndex: entryB[1],
              fitness: fitnessB,
            },
          ]
        }
        return entries.map((entry) => ({
          speciesIndex: entry[0],
          organismIndex: entry[1],
          fitness: 0,
        }))
      }
    ),
  } as unknown as EvaluationSchedulerContext<AnyGenome<any>>

  let finalResults: GlickoResultData[] = []
  let finalHeroes: GlickoHeroData[] = []

  // Run 3 generations
  for (let gen = 0; gen < 3; gen++) {
    const genomes: Array<GenomeEntry<AnyGenome<any>>> = Array.from(
      { length: populationSize },
      (_, i): GenomeEntry<AnyGenome<any>> => [
        0,
        i,
        {
          id: i + gen * 100,
          neurons: [],
          connections: [],
        } as unknown as AnyGenome<any>,
      ]
    )

    let capturedHeroes: Array<[GenomeEntry<AnyGenome<any>>, any]> = []
    strategy.options.onHeroesUpdated = (newHeroes) => {
      capturedHeroes = newHeroes
    }

    const results: GlickoResultData[] = []

    for await (const fitnessData of strategy.evaluate(mockContext, genomes)) {
      const [speciesIndex, organismIndex, fitness] = fitnessData
      const entryId = toId([speciesIndex, organismIndex, {}])

      results.push({
        entryId,
        speciesIndex,
        organismIndex,
        fitness,
        components: {
          seedScore: 0.5,
          environmentScore: 0.5,
          glickoScore: 0.5 + gen * 0.1, // Simulate improvement
          conservativeScore: 0.4 + gen * 0.05,
        },
        rawData: {
          glickoRating: 1500 + gen * 100,
          glickoRd: 350 - gen * 20,
          glickoVol: 0.06,
          environmentTotal: 0,
          environmentCount: 1,
          ...(gen > 0 ? { previousRating: 1500 + (gen - 1) * 100 } : {}),
        },
      })
    }

    if (gen === 2) {
      finalResults = results
      finalHeroes = capturedHeroes.map(([entry, glickoData]) => ({
        generation: gen,
        entryId: toId(entry),
        rating: glickoData.rating,
        rd: glickoData.rd,
        vol: glickoData.vol,
      }))
    }
  }

  const fixture: GlickoEvaluationFixture = {
    timestamp: new Date().toISOString(),
    generation: 3,
    populationSize,
    config,
    results: finalResults,
    heroes: finalHeroes,
  }

  const fixturePath = join(__dirname, 'glicko-scoring-gen3.json')
  await writeFile(fixturePath, JSON.stringify(fixture, null, 2))

  console.log(`✅ Fixture saved to: ${fixturePath}`)
  expect(finalResults.length).toBe(populationSize)
})
