import type { StaticExecutor } from '@neat-evolution/executor'
import { createRNG } from '@neat-evolution/utils'
import { describe, expect, it } from 'vite-plus/test'
import { createEnvironment } from '../src/createEnvironment.js'
import { INPUT_COUNT } from '../src/encoding/encodingPresets.js'
import { HexagonoidsEnvironment } from '../src/HexagonoidsEnvironment.js'
import { DEFAULT_HEXAGONOIDS_ENVIRONMENT_CONFIG } from '../src/HexagonoidsEnvironmentConfig.js'

/** A network that returns 0.5 for all outputs. */
function createMidpointExecutor(): StaticExecutor {
  const forward = () => [0.5, 0.5, 0.5, 0.5]
  return { forward, forwardBatch: (batch) => batch.map(forward) }
}

/** A network that turns, thrusts and fires in a fixed pattern. */
function createWaveExecutor(): StaticExecutor {
  let i = 0
  const forward = () => {
    i++
    return [1.1, 2.3, 3.7, 4.1].map((rate) => Math.sin(i * rate) * 0.5 + 0.5)
  }
  return { forward, forwardBatch: (batch) => batch.map(forward) }
}

describe('HexagonoidsEnvironment', () => {
  const simulationOverrides = {
    curriculumEnabled:
      DEFAULT_HEXAGONOIDS_ENVIRONMENT_CONFIG.simulation.curriculumEnabled,
    curriculumCount:
      DEFAULT_HEXAGONOIDS_ENVIRONMENT_CONFIG.simulation.curriculumCount,
    scenariosPerOrganism:
      DEFAULT_HEXAGONOIDS_ENVIRONMENT_CONFIG.simulation.scenariosPerOrganism,
    scenarioMaxTicks:
      DEFAULT_HEXAGONOIDS_ENVIRONMENT_CONFIG.simulation.scenarioMaxTicks,
  }

  it('has correct description', () => {
    const env = new HexagonoidsEnvironment()
    expect(env.description).toEqual({ inputs: INPUT_COUNT, outputs: 4 })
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

  it('plays the same games for the same random numbers', () => {
    const env = new HexagonoidsEnvironment({
      simulation: {
        maxTicks: 1000,
        dtMs: 33,
        useFastThrust: true,
        ...simulationOverrides,
      },
    })
    const evaluate = (seed: string) =>
      env.evaluate(createWaveExecutor(), { rng: createRNG(seed) })
    expect(evaluate('a')).toBe(evaluate('a'))
    expect(evaluate('b')).not.toBe(evaluate('a'))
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
    expect(env.description).toEqual({ inputs: INPUT_COUNT, outputs: 4 })
    expect(typeof env.evaluate(createMidpointExecutor())).toBe('number')
  })
})
