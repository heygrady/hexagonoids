import type {
  AnyGenome,
  EvaluationResult,
  GenomeEntry,
} from '@neat-evolution/core'
import type { EvaluationSchedulerContext } from '@neat-evolution/evaluation-schedule'
import { createRNG } from '@neat-evolution/utils'
import { describe, expect, it } from 'vite-plus/test'

import {
  createWorldSchedule,
  gamesForGeneration,
  roundsForGeneration,
} from '../src/createWorldSchedule.js'

/** A network of a population, and nothing of it is used here. */
const entry = (index: number): GenomeEntry => [
  index % 3,
  index,
  {} as AnyGenome,
]

/** Runs the schedule on seven networks, which score their index, and 100 more in each world but the first. */
const run = async (seed: string) => {
  const worlds: number[][] = []
  const seeds: Array<string | undefined> = []
  const context: Partial<EvaluationSchedulerContext> = {
    rng: createRNG(seed),
    evaluateGroup: async (group, worldSeed): Promise<EvaluationResult[]> => {
      const bonus = worlds.length === 0 ? 0 : 100
      worlds.push(group.map(([, organism]) => organism))
      seeds.push(worldSeed)
      return group.map(([speciesIndex, organismIndex]) => ({
        speciesIndex,
        organismIndex,
        fitness: organismIndex + bonus,
      }))
    },
  }
  const schedule = createWorldSchedule({ rounds: 2, networks: 4 })
  const scores = await Array.fromAsync(
    schedule.evaluate(
      context as EvaluationSchedulerContext,
      Array.from({ length: 7 }, (_, i) => entry(i))
    )
  )
  return { worlds, seeds, scores }
}

describe('createWorldSchedule', () => {
  it('deals every network out once in each round', async () => {
    const { worlds, seeds } = await run('deal')
    expect(worlds.map((world) => world.length)).toEqual([4, 3, 4, 3])
    for (const round of [worlds.slice(0, 2), worlds.slice(2)]) {
      expect(round.flat().sort()).toEqual([0, 1, 2, 3, 4, 5, 6])
    }
    expect(worlds.slice(0, 2)).not.toEqual(worlds.slice(2))
    expect(new Set(seeds).size).toBe(4)
  })

  it('gives each network the average of its worlds, once', async () => {
    const { worlds, scores } = await run('average')
    expect(scores).toHaveLength(7)
    for (const [species, organism, fitness] of scores) {
      expect(species).toBe(organism % 3)
      const wasInTheFirst = worlds[0]?.includes(organism) === true
      expect(fitness).toBe(organism + (wasInTheFirst ? 50 : 100))
    }
  })

  it('deals the same way for the same seed', async () => {
    expect(await run('a')).toEqual(await run('a'))
    expect((await run('b')).worlds).not.toEqual((await run('a')).worlds)
  })

  it('ramps games and rounds smoothly for mature populations', () => {
    expect(gamesForGeneration(1)).toBe(40)
    expect(gamesForGeneration(99)).toBe(40)
    expect(gamesForGeneration(100)).toBe(40)
    expect(gamesForGeneration(120)).toBe(60)
    expect(gamesForGeneration(140)).toBe(80)
    expect(gamesForGeneration(200)).toBe(80)

    expect(roundsForGeneration(50, 10, 4)).toBe(4)
    expect(roundsForGeneration(120, 10, 4)).toBe(6)
    expect(roundsForGeneration(140, 10, 4)).toBe(8)
  })

  it('persists generation count across save/restore for adaptive rounds', async () => {
    const context = (
      roundsOut: number[]
    ): Partial<EvaluationSchedulerContext> => ({
      rng: createRNG('adaptive'),
      evaluateGroup: async (group): Promise<EvaluationResult[]> => {
        roundsOut.push(group.length)
        return group.map(([speciesIndex, organismIndex]) => ({
          speciesIndex,
          organismIndex,
          fitness: organismIndex,
        }))
      },
    })

    const genomes = Array.from({ length: 4 }, (_, i) => entry(i))
    const first = createWorldSchedule({
      rounds: 4,
      networks: 4,
      flightsPerWorld: 10,
      adaptiveGames: {
        minGames: 40,
        maxGames: 80,
        rampStart: 100,
        rampEnd: 140,
      },
      initialGeneration: 139,
    })
    const firstWorlds: number[] = []
    await Array.fromAsync(
      first.evaluate(
        context(firstWorlds) as EvaluationSchedulerContext,
        genomes
      )
    )
    expect(firstWorlds).toHaveLength(8)

    const saved = first.save?.((g) => g)
    const resumed = createWorldSchedule({
      rounds: 4,
      networks: 4,
      flightsPerWorld: 10,
      adaptiveGames: {
        minGames: 40,
        maxGames: 80,
        rampStart: 100,
        rampEnd: 140,
      },
    })
    resumed.restore?.(saved, (g) => g as AnyGenome)
    const resumedWorlds: number[] = []
    await Array.fromAsync(
      resumed.evaluate(
        context(resumedWorlds) as EvaluationSchedulerContext,
        genomes
      )
    )
    expect(resumedWorlds).toHaveLength(8)
  })

  it('snapshots Hall-of-Fame opponents deterministically, filters their scores, and persists across save/restore', async () => {
    const genomes = Array.from({ length: 4 }, (_, i): GenomeEntry => [
      0,
      i,
      { id: `g-${i}` } as unknown as AnyGenome,
    ])
    const seenWorlds: number[][] = []
    const makeContext = (): Partial<EvaluationSchedulerContext> => ({
      rng: createRNG('hof'),
      evaluateGroup: async (group): Promise<EvaluationResult[]> => {
        seenWorlds.push(group.map(([species]) => species))
        return group.map(([speciesIndex, organismIndex]) => ({
          speciesIndex,
          organismIndex,
          fitness: speciesIndex < 0 ? 999 : organismIndex * 10,
        }))
      },
    })

    const schedule = createWorldSchedule({
      rounds: 1,
      networks: 4,
      hallOfFame: { snapshotGenerations: [1, 2], maxOpponents: 2 },
    })

    // Gen 1: no opponents yet; snapshots organism 3 (highest fitness 30).
    const gen1 = await Array.fromAsync(
      schedule.evaluate(makeContext() as EvaluationSchedulerContext, genomes)
    )
    expect(seenWorlds[0]).toEqual([0, 0, 0, 0])
    expect(gen1).toHaveLength(4)

    // Gen 2: 1 frozen opponent appended (speciesIndex -1), filtered from yielded scores.
    const gen2 = await Array.fromAsync(
      schedule.evaluate(makeContext() as EvaluationSchedulerContext, genomes)
    )
    expect(seenWorlds[1]).toEqual([0, 0, 0, 0, -1])
    expect(gen2).toHaveLength(4)
    expect(gen2.every(([species]) => species === 0)).toBe(true)

    // Save & restore preserves both frozen opponents.
    const saved = schedule.save?.((g) => ({ saved: g }))
    const resumed = createWorldSchedule({
      rounds: 1,
      networks: 4,
      hallOfFame: { snapshotGenerations: [1, 2], maxOpponents: 2 },
    })
    resumed.restore?.(saved, (s) => (s as { saved: AnyGenome }).saved)

    const gen3 = await Array.fromAsync(
      resumed.evaluate(makeContext() as EvaluationSchedulerContext, genomes)
    )
    expect(seenWorlds[2]).toEqual([0, 0, 0, 0, -1, -1])
    expect(gen3).toHaveLength(4)
  })

  it('maintains a rolling Hall-of-Fame pool and samples deterministically', async () => {
    const genomes = Array.from({ length: 4 }, (_, i): GenomeEntry => [
      0,
      i,
      { id: `g-${i}` } as unknown as AnyGenome,
    ])
    const runPool = async (seed: string) => {
      const sampledByGen: string[][] = []
      const schedule = createWorldSchedule({
        rounds: 1,
        networks: 4,
        hallOfFame: { snapshotEvery: 1, poolSize: 3, maxOpponents: 2 },
      })
      for (let gen = 0; gen < 6; gen++) {
        const ctx: Partial<EvaluationSchedulerContext> = {
          rng: createRNG(`${seed}:${gen}`),
          evaluateGroup: async (group): Promise<EvaluationResult[]> => {
            sampledByGen.push(
              group
                .filter(([species]) => species < 0)
                .map(([, , g]) => (g as unknown as { id: string }).id)
            )
            return group.map(([speciesIndex, organismIndex]) => ({
              speciesIndex,
              organismIndex,
              fitness:
                speciesIndex < 0 ? 999 : organismIndex === gen % 4 ? 100 : 10,
            }))
          },
        }
        await Array.fromAsync(
          schedule.evaluate(ctx as EvaluationSchedulerContext, genomes)
        )
      }
      const saved = schedule.save?.((g) => g) as {
        hallOfFame?: Array<{ id: string }>
      }
      return { sampledByGen, savedPool: saved.hallOfFame?.map((g) => g.id) }
    }

    const first = await runPool('rolling-hof')
    const second = await runPool('rolling-hof')
    // Pool is capped at poolSize=3 (most recent winners from gens 4, 5, 6 -> indices 3, 0, 1).
    expect(first.savedPool).toEqual(['g-3', 'g-0', 'g-1'])
    // Gen 1 has 0 opponents, gen 2 has 1, gens 3-6 sample 2 from the pool.
    expect(first.sampledByGen.map((s) => s.length)).toEqual([0, 1, 2, 2, 2, 2])
    // Identical seeds produce identical sampled sparring opponents.
    expect(second).toEqual(first)
  })
})
