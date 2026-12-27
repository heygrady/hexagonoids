import {
  getPackedPhenotype,
  INPUT_COUNT,
  setAcceleratedRunner,
  tryAutoLoadNodeRunner,
} from '@heygrady/hexagonoids-environment'
import { Activation, NodeType, toNodeKey } from '@neat-evolution/core'
import { championExecutor } from '@neat-evolution/evolution-session'
import { algorithms } from '@neat-evolution/evolution-session/algorithms'
import { afterEach, describe, expect, it } from 'vite-plus/test'

import { createTraining } from '../src/createTraining.js'
import {
  buildPolishWorlds,
  extractLinkWeights,
  type OptimizerName,
  polishChampion,
  polishChampionAsync,
  pruneChampionLinks,
  type WorldEvaluationTask,
} from '../src/polish.js'

describe('polishChampion', () => {
  it('polishes a CPPN champion with SNES deterministically and resumes from state', async () => {
    const training = createTraining({
      method: 'CPPN',
      goal: 'hunter',
      populationSize: 8,
      games: 2,
      maxTicks: 60,
      seed: 'polish-base',
    })
    await training.evolve({ generations: 1 })
    const base = training.checkpoint?.champion
    if (base == null) throw new Error('Expected base champion')

    const baseWeights = extractLinkWeights(base)
    expect(baseWeights.length).toBeGreaterThan(0)

    const options = {
      optimizer: 'SNES' as const,
      goal: 'hunter' as const,
      populationSize: 4,
      worldSize: 4,
      games: 2,
      rounds: 1,
      maxTicks: 40,
      steps: 2,
      seed: 'snes-det',
    }

    const first = polishChampion(base, options)
    const second = polishChampion(base, options)

    expect(first.steps).toBe(2)
    expect(first.champion.generation).toBe(base.generation + 2)
    expect(extractLinkWeights(first.champion)).toEqual(
      extractLinkWeights(second.champion)
    )
    expect(first.state).toEqual(second.state)

    // Resumed state advances cleanly and produces a valid packedPhenotype v1 executor
    const resumed = polishChampion(first.champion, {
      ...options,
      state: first.state,
      steps: 1,
    })
    expect(resumed.state.step).toBe(3)

    const executor = championExecutor(algorithms.CPPN, resumed.champion)
    expect(getPackedPhenotype(executor)?.version).toBe(1)
    expect(executor.forward(new Array(INPUT_COUNT).fill(0.5))).toHaveLength(4)
  })

  it.each<[OptimizerName, string]>([
    ['SNES', 'snes'],
    ['AntitheticES', 'antithetic-es'],
    ['PGPE', 'pgpe'],
    ['CMAES', 'cmaes'],
  ])('supports %s optimizer', async (optimizer, expectedType) => {
    const training = createTraining({
      method: 'CPPN',
      goal: 'miner',
      populationSize: 8,
      games: 2,
      maxTicks: 60,
      seed: `opt-${optimizer}`,
    })
    await training.evolve({ generations: 1 })
    const base = training.checkpoint?.champion
    if (base == null) throw new Error('Expected base champion')

    const result = polishChampion(base, {
      optimizer,
      goal: 'miner',
      populationSize: 4,
      worldSize: 4,
      games: 2,
      rounds: 1,
      maxTicks: 40,
      steps: 1,
      seed: `run-${optimizer}`,
    })

    expect(result.steps).toBe(1)
    expect(result.state.type).toBe(expectedType)
  })

  it('keeps mirror pairs in the same world and matches polishChampion asynchronously', async () => {
    const training = createTraining({
      method: 'CPPN',
      goal: 'hunter',
      populationSize: 8,
      games: 2,
      maxTicks: 60,
      seed: 'polish-async-base',
    })
    await training.evolve({ generations: 1 })
    const base = training.checkpoint?.champion
    if (base == null) throw new Error('Expected base champion')

    const options = {
      optimizer: 'SNES' as const,
      goal: 'hunter' as const,
      populationSize: 6,
      worldSize: 4,
      games: 2,
      rounds: 2,
      maxTicks: 40,
      steps: 2,
      seed: 'snes-async-det',
    }

    const syncResult = polishChampion(base, options)
    const asyncResult = await polishChampionAsync(base, options)

    expect(extractLinkWeights(asyncResult.champion)).toEqual(
      extractLinkWeights(syncResult.champion)
    )
    expect(asyncResult.state).toEqual(syncResult.state)

    // Custom evaluateWorld callback receives all worlds with mirror pairs co-located.
    const seenTasks: WorldEvaluationTask[] = []
    let activeCalls = 0
    let maxConcurrency = 0
    const custom = await polishChampionAsync(base, {
      ...options,
      steps: 1,
      preserveGeneration: true,
      evaluateWorld: async (task) => {
        seenTasks.push(task)
        activeCalls++
        maxConcurrency = Math.max(maxConcurrency, activeCalls)
        await Promise.resolve()
        activeCalls--
        return task.weights.map((w) => -(w[0] ?? 0))
      },
    })

    expect(custom.champion.generation).toBe(base.generation)
    expect(seenTasks.length).toBeGreaterThan(1)
    expect(maxConcurrency).toBeGreaterThan(1)
    for (const task of seenTasks) {
      expect(task.indices.length % 2).toBe(0)
      for (let i = 0; i < task.indices.length; i += 2) {
        const a = task.indices[i]
        const b = task.indices[i + 1]
        expect(a).toBeDefined()
        expect(b).toBe((a ?? -1) + 1)
      }
    }
    expect(
      buildPolishWorlds(
        Array.from({ length: 6 }, () => new Float64Array([1])),
        { derive: () => ({ gen: () => 0.5, toSeed: () => 's' }) } as never,
        2,
        4
      )
    ).toHaveLength(4)
  })
})

describe('pruneChampionLinks', () => {
  afterEach(() => {
    tryAutoLoadNodeRunner('auto')
  })

  it('drops weak links while preserving output connectivity, minLinks floor, and removing orphan hidden nodes', async () => {
    const training = createTraining({
      method: 'CPPN',
      goal: 'hunter',
      populationSize: 8,
      games: 2,
      maxTicks: 60,
      seed: 'prune-base',
    })
    await training.evolve({ generations: 1 })
    const base = training.checkpoint?.champion
    if (base == null) throw new Error('Expected base champion')

    const synthetic = structuredClone(base)
    const factory = synthetic.genome.factoryOptions as {
      hiddenNodes: Array<[number, number, Activation]>
      links: Array<[number, number, number, number]>
    }
    const in0 = toNodeKey(NodeType.Input, 0)
    const out0 = toNodeKey(NodeType.Output, 0)
    const out1 = toNodeKey(NodeType.Output, 1)
    const hidUsed = toNodeKey(NodeType.Hidden, 900)
    const hidOrphan = toNodeKey(NodeType.Hidden, 901)

    factory.hiddenNodes = [
      [900, 0, Activation.Sigmoid],
      [901, 0, Activation.Sigmoid],
    ]
    factory.links = [
      [in0, hidUsed, 0.8, 1],
      [hidUsed, out0, 0.7, 2],
      // Weakest output-1 link must still be preserved for output connectivity.
      [in0, out1, 0.01, 3],
      // Weak link referencing orphan hidden node should be dropped along with the node.
      [in0, hidOrphan, 0.005, 4],
      [hidOrphan, out0, 0.004, 5],
      [in0, out0, -0.02, 6],
    ]

    const pruned = pruneChampionLinks(synthetic, {
      minWeight: 0.05,
      minLinks: 2,
    })
    const prunedFactory = pruned.genome.factoryOptions as {
      hiddenNodes: Array<[number, number, number]>
      links: Array<[number, number, number, number]>
    }

    expect(prunedFactory.links).toHaveLength(3)
    expect(prunedFactory.links.map((l) => l[3])).toEqual([1, 2, 3])
    expect(prunedFactory.hiddenNodes.map((n) => n[0])).toEqual([900])

    // Enforces minLinks floor when fewer links exceed minWeight.
    const floored = pruneChampionLinks(synthetic, {
      minWeight: 10,
      minLinks: 4,
    })
    expect(extractLinkWeights(floored)).toHaveLength(4)

    // Still executes cleanly with packedPhenotype v1.
    const executor = championExecutor(algorithms.CPPN, pruned)
    expect(getPackedPhenotype(executor)?.version).toBe(1)
  })

  it('uses accelerated flyTogetherBatch in polishChampion and polishChampionAsync when available', async () => {
    const training = createTraining({
      method: 'CPPN',
      goal: 'hunter',
      populationSize: 8,
      games: 2,
      maxTicks: 60,
      seed: 'batch-polish-base',
    })
    await training.evolve({ generations: 1 })
    const base = training.checkpoint?.champion
    if (base == null) throw new Error('Expected base champion')

    let batchCalls = 0
    let singleCalls = 0
    setAcceleratedRunner({
      kind: 'napi',
      flyTogether: (phenotypes) => {
        singleCalls++
        return {
          metrics: phenotypes.map(() => []),
          closeCallShares: phenotypes.map(() => null),
        }
      },
      flyTogetherBatch: (groups) => {
        batchCalls++
        return groups.map((group) => ({
          metrics: group.map((_, i) => [
            {
              score: i + 1,
              aliveFrames: 10,
              elapsedTicks: 10,
              timeAlive: 330,
              timeMoving: 330,
              deaths: 1,
              shotsFired: 1,
              thrustFrames: 10,
              fireFrames: 1,
              leftFrames: 0,
              rightFrames: 0,
              distanceTraveled: 1,
              hits: [],
            },
          ]),
          closeCallShares: group.map(() => 1),
        }))
      },
    })

    const opts = {
      optimizer: 'SNES' as const,
      goal: 'hunter' as const,
      populationSize: 6,
      worldSize: 4,
      games: 2,
      rounds: 2,
      maxTicks: 40,
      steps: 2,
      seed: 'batch-det',
    }
    const syncRes = polishChampion(base, opts)
    const asyncRes = await polishChampionAsync(base, opts)

    expect(singleCalls).toBe(0)
    expect(batchCalls).toBe(4) // 2 steps * 2 runs
    expect(extractLinkWeights(asyncRes.champion)).toEqual(
      extractLinkWeights(syncRes.champion)
    )
    expect(asyncRes.state).toEqual(syncRes.state)
  })
})
