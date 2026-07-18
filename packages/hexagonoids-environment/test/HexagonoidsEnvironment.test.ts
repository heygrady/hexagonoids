import { createGenomeUpdate } from '@neat-evolution/core'
import type { PartialEvaluationContext } from '@neat-evolution/evaluation-runtime'
import type {
  BatchInputs,
  BatchOutputs,
  Inputs,
  Outputs,
  StaticExecutor,
  TrainableExecutor,
} from '@neat-evolution/executor'
import type {
  StepAgent,
  StepEpisodeResult,
  StepOutcome,
} from '@neat-evolution/rl-core'
import { createRNG, type RNG } from '@neat-evolution/utils'
import { describe, expect, it } from 'vitest'
import { createEnvironment } from '../src/createEnvironment.js'
import { INPUT_COUNT } from '../src/encoding/encodingPresets.js'
import { HexagonoidsEnvironment } from '../src/HexagonoidsEnvironment.js'
import { DEFAULT_HEXAGONOIDS_ENVIRONMENT_CONFIG } from '../src/HexagonoidsEnvironmentConfig.js'

/** A trivial StaticExecutor that returns 0.5 for all outputs. */
function createMidpointExecutor(): StaticExecutor {
  return {
    forward(_inputs: Inputs): Outputs {
      return new Array(7).fill(0.5)
    },
    forwardBatch(batch: BatchInputs): BatchOutputs {
      return batch.map((_inputs) => new Array(7).fill(0.5))
    },
  }
}

/** A StaticExecutor that returns pseudo-random outputs. */
function createRandomExecutor(): StaticExecutor {
  let i = 0
  return {
    forward(_inputs: Inputs): Outputs {
      i++
      return [
        Math.sin(i * 1.1) * 0.5 + 0.5,
        Math.sin(i * 2.3) * 0.5 + 0.5,
        Math.sin(i * 3.7) * 0.5 + 0.5,
        Math.sin(i * 4.1) * 0.5 + 0.5,
        Math.sin(i * 5.3) * 0.5 + 0.5,
        Math.sin(i * 6.7) * 0.5 + 0.5,
        Math.sin(i * 7.9) * 0.5 + 0.5,
      ]
    },
    forwardBatch(batch: BatchInputs): BatchOutputs {
      return batch.map((_inputs) => {
        i++
        return [
          Math.sin(i * 1.1) * 0.5 + 0.5,
          Math.sin(i * 2.3) * 0.5 + 0.5,
          Math.sin(i * 3.7) * 0.5 + 0.5,
          Math.sin(i * 4.1) * 0.5 + 0.5,
          Math.sin(i * 5.3) * 0.5 + 0.5,
          Math.sin(i * 6.7) * 0.5 + 0.5,
          Math.sin(i * 7.9) * 0.5 + 0.5,
        ]
      })
    },
  }
}

describe('HexagonoidsEnvironment', () => {
  const simulationOverrides = {
    curriculumCount:
      DEFAULT_HEXAGONOIDS_ENVIRONMENT_CONFIG.simulation.curriculumCount,
    scenariosPerOrganism:
      DEFAULT_HEXAGONOIDS_ENVIRONMENT_CONFIG.simulation.scenariosPerOrganism,
    scenarioMaxTicks:
      DEFAULT_HEXAGONOIDS_ENVIRONMENT_CONFIG.simulation.scenarioMaxTicks,
  }

  it('has correct description', () => {
    const env = new HexagonoidsEnvironment()
    expect(env.description).toEqual({ inputs: INPUT_COUNT, outputs: 7 })
  })

  it('isAsync is false', () => {
    const env = new HexagonoidsEnvironment()
    expect(env.isAsync).toBe(false)
  })

  it('evaluate returns a number', () => {
    const env = new HexagonoidsEnvironment({
      simulation: {
        maxTicks: 100,
        dtMs: 33,
        useFastThrust: true,
        ...simulationOverrides,
      },
    })
    const executor = createMidpointExecutor()
    const result = env.evaluate(executor)
    expect(typeof result).toBe('number')
    expect(Number.isFinite(result)).toBe(true)
  })

  it('same seed + same executor produces same result (determinism)', () => {
    const env = new HexagonoidsEnvironment({
      simulation: {
        maxTicks: 100,
        dtMs: 33,
        useFastThrust: true,
        ...simulationOverrides,
      },
    })
    // Use a fake RNG that returns the same value to produce identical seeds
    const makeRng = (): RNG => {
      const rng: RNG = {
        gen: () => 0.42,
        genIntRange: (min: number, _max: number) => min,
        genBool: () => true,
        genGaussian: () => 0,
        derive: () => rng,
        deriveInt: () => rng,
        toSeed: () => '__rng:0',
      }
      return rng
    }
    const executor1 = createMidpointExecutor()
    const executor2 = createMidpointExecutor()
    const result1 = env.evaluate(executor1, { rng: makeRng() })
    const result2 = env.evaluate(executor2, { rng: makeRng() })
    expect(result1).toBe(result2)
  })

  it('evaluateBatch returns array of numbers', () => {
    const env = new HexagonoidsEnvironment({
      simulation: {
        maxTicks: 50,
        dtMs: 33,
        useFastThrust: true,
        ...simulationOverrides,
      },
    })
    const executors = [createMidpointExecutor(), createRandomExecutor()]
    const results = env.evaluateBatch(executors)
    expect(results).toHaveLength(2)
    for (const r of results) {
      expect(typeof r).toBe('number')
    }
  })

  it('evaluateAsync throws', async () => {
    const env = new HexagonoidsEnvironment()
    await expect(env.evaluateAsync(createMidpointExecutor())).rejects.toThrow(
      'evaluateAsync is not implemented'
    )
  })

  it('evaluateBatchAsync throws', async () => {
    const env = new HexagonoidsEnvironment()
    await expect(
      env.evaluateBatchAsync([createMidpointExecutor()])
    ).rejects.toThrow('evaluateBatchAsync is not implemented')
  })

  it('toFactoryOptions → createEnvironment round-trip', () => {
    const env = new HexagonoidsEnvironment({
      simulation: {
        maxTicks: 200,
        dtMs: 33,
        useFastThrust: true,
        ...simulationOverrides,
      },
    })
    const options = env.toFactoryOptions()
    const env2 = createEnvironment(options)
    expect(env2.description).toEqual(env.description)
    expect(env2.toFactoryOptions()).toEqual(options)
  })

  it('createEnvironment with undefined uses defaults', () => {
    const env = createEnvironment(undefined)
    expect(env.description).toEqual({ inputs: INPUT_COUNT, outputs: 7 })
    expect(typeof env.evaluate(createMidpointExecutor())).toBe('number')
  })

  it('pairs every action with its post-action observation and truthful episode totals', () => {
    const observations: Float64Array[] = []
    const outcomes: StepOutcome[] = []
    const episodeResults: StepEpisodeResult[] = []
    const agent: StepAgent = {
      act(observation) {
        observations.push(Float64Array.from(observation))
        return Float64Array.from([1, 0, 0, 1, 0, 1, 0])
      },
      completeStep(outcome) {
        outcomes.push({
          ...outcome,
          nextState: Float64Array.from(outcome.nextState),
        })
      },
      startEpisode() {},
      endEpisode(result) {
        episodeResults.push(result)
      },
      finalize() {},
    }
    const env = new HexagonoidsEnvironment({
      simulation: {
        maxTicks: 3,
        dtMs: 33,
        useFastThrust: true,
        ...simulationOverrides,
      },
      scenarioWeight: 0,
      fullGameWeight: 1,
      curriculumWeight: 0,
    })

    env.evaluateStepAgent(agent)

    expect(outcomes).toHaveLength(3)
    expect(observations).toHaveLength(3)
    const firstOutcome = outcomes[0]
    const firstObservation = observations[0]
    const secondObservation = observations[1]
    const lastOutcome = outcomes.at(-1)
    expect(firstOutcome).toBeDefined()
    expect(firstObservation).toBeDefined()
    expect(secondObservation).toBeDefined()
    expect(lastOutcome).toBeDefined()
    if (
      firstOutcome == null ||
      firstObservation == null ||
      secondObservation == null ||
      lastOutcome == null
    ) {
      throw new Error('Expected three complete transitions')
    }
    expect(Array.from(firstOutcome.nextState)).toEqual(
      Array.from(secondObservation)
    )
    expect(Array.from(firstOutcome.nextState)).not.toEqual(
      Array.from(firstObservation)
    )
    expect(episodeResults).toHaveLength(1)
    const episodeResult = episodeResults[0]
    expect(episodeResult).toBeDefined()
    if (episodeResult == null) throw new Error('Expected one episode result')
    expect(episodeResult).toMatchObject({
      totalSteps: outcomes.length,
      terminated: lastOutcome.terminated,
      truncated: lastOutcome.truncated,
    })
    expect(episodeResult.episodeReturn).toBeCloseTo(
      outcomes.reduce((sum, outcome) => sum + outcome.reward, 0)
    )
  })

  it('uses the redeveloped learner-disabled policy as canonical fitness', () => {
    const env = new HexagonoidsEnvironment({
      simulation: {
        maxTicks: 2,
        dtMs: 33,
        useFastThrust: true,
        ...simulationOverrides,
      },
      scenarioWeight: 0,
      fullGameWeight: 1,
      curriculumWeight: 0,
    })
    const candidateExecutor = createMidpointExecutor()
    const update = createGenomeUpdate({
      algorithm: 'hexagonoids-test',
      sourceRevision: 0,
      structuralSignature: 'hexagonoids-test',
      parameters: [],
    })
    const trainable: TrainableExecutor = {
      forward: () => new Float64Array(7).fill(0.5),
      forwardBatch: (batch) => batch.map(() => new Float64Array(7).fill(0.5)),
      backward() {},
      accumulateBackward() {},
      applyGradients() {},
      zeroGradients() {},
      getParameterActions: () => [],
      getOwnedParameters: () => [],
      getWeightGradients: () => new Float64Array(0),
      getOwnedGradients: () => [],
      applyOwnedGradients() {},
      createSnapshot: () => candidateExecutor,
      createRedevelopedCandidate: () => ({
        id: 'hexagonoids-test-candidate',
        executor: candidateExecutor,
        update,
      }),
      getDevelopmentMetrics: () => ({
        numericRefreshCount: 1,
        fullRedevelopmentCount: 1,
        zeroGradientUpdateCount: 0,
        zeroDisplacementUpdateCount: 0,
      }),
    }
    let phaseScores:
      | {
          onlineAdaptationScore: number
          redevelopedFinalScore: number
        }
      | undefined
    const context: PartialEvaluationContext = {
      rng: createRNG('hexagonoids-topology-epoch'),
      createRedevelopedCandidate: () => ({
        id: 'hexagonoids-test-candidate',
        executor: candidateExecutor,
        update,
      }),
      recordLearningPhaseScores: (_executor, scores) => {
        phaseScores = scores
      },
    }
    const adaptingAgent: StepAgent = {
      act: () => Float64Array.from([1, 0, 0, 1, 0, 1, 0]),
      completeStep() {},
      startEpisode() {},
      endEpisode() {},
      finalize() {},
    }

    const fitness = env.evaluateStepAgent(adaptingAgent, context, trainable)

    if (phaseScores == null) throw new Error('Expected learning phase scores')
    expect(fitness).toBe(phaseScores.redevelopedFinalScore)
    expect(Number.isFinite(phaseScores.onlineAdaptationScore)).toBe(true)
  })

  it('credits the first action with its tactical potential change', () => {
    const rewards: number[] = []
    const agent: StepAgent = {
      act() {
        return Float64Array.from([1, 0, 0, 1, 0, 1, 0])
      },
      completeStep(outcome) {
        rewards.push(outcome.reward)
      },
      startEpisode() {},
      endEpisode() {},
      finalize() {},
    }
    const env = new HexagonoidsEnvironment({
      simulation: {
        maxTicks: 1,
        dtMs: 33,
        useFastThrust: true,
        ...simulationOverrides,
      },
      scenarioWeight: 0,
      fullGameWeight: 1,
      curriculumWeight: 0,
      rewardConfig: {
        survivalReward: 0,
        thrustReward: 0,
        engagementReward: 1,
        progressReward: 1,
        actionBandCost: 0,
        turnConflictPenalty: 0,
        scoreScale: 0,
        shotPenalty: 0,
        deathPenalty: 0,
        rockReward: 0,
        bulletAimReward: 0,
        bulletAimOutOfRangeScale: 0,
        bulletMissDemerit: 0,
      },
    })

    env.evaluateStepAgent(agent)

    expect(rewards).toHaveLength(1)
    expect(rewards[0]).not.toBe(0)
  })
})
