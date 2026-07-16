import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'

import { train } from '../src/features/training/train.js'

describe('PPO worker evaluation', () => {
  test.each([
    { method: 'NEAT' as const, isLamarckian: false, mode: 'Baldwinian' },
    {
      method: 'HyperNEAT' as const,
      isLamarckian: true,
      mode: 'Lamarckian',
    },
  ])('runs $mode $method training through a worker', async ({
    method,
    isLamarckian,
    mode,
  }) => {
    const outputDir = await mkdtemp(
      join(tmpdir(), `hex-ppo-${mode.toLowerCase()}-`)
    )
    try {
      const result = await train({
        method,
        populationSize: 4,
        iterations: 1,
        secondsLimit: 0,
        earlyStopPatience: 2,
        evaluationSeedsPerOrganism: 1,
        baseSeed: `ppo-worker-${mode.toLowerCase()}`,
        maxTicks: 2,
        dtMs: 33,
        threadCount: 1,
        scenarioWeight: 0,
        fullGameWeight: 1,
        curriculumWeight: 0,
        rlMode: 'ppo',
        rlLearningRate: 0.001,
        rlIsLamarckian: isLamarckian,
        rlEpochs: 1,
        rlMinibatchSize: 2,
        rlBatchTransitions: 64,
        outputDir,
      })

      expect(result.mode).toBe('training')
      if (result.mode === 'training') {
        expect(Number.isFinite(result.bestFitness)).toBe(true)
        expect(result.method).toBe(method)
      }
    } finally {
      await rm(outputDir, { recursive: true, force: true })
    }
  }, 60_000)
})
