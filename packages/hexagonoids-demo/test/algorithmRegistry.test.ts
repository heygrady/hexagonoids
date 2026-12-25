import { describe, expect, it } from 'vite-plus/test'
import {
  createHexagonoidsPlainNEATConfigOptions,
  DEFAULT_TRAINING_METHOD,
  getAlgorithmDefinition,
  getAlgorithmDefinitions,
  HEXAGONOIDS_IO,
  SUPPORTED_ALGORITHMS,
  type SupportedAlgorithm,
} from '../src/algorithmRegistry.js'
import { defaultProfile } from '../src/features/profiles/index.js'

describe('algorithmRegistry', () => {
  it('exposes all five supported methods', () => {
    expect(SUPPORTED_ALGORITHMS).toEqual([
      'NEAT',
      'CPPN',
      'HyperNEAT',
      'ES-HyperNEAT',
      'DES-HyperNEAT',
    ])
    expect(getAlgorithmDefinitions()).toHaveLength(5)
  })

  it('trains HyperNEAT by default', () => {
    expect(DEFAULT_TRAINING_METHOD).toBe('HyperNEAT')
    expect(defaultProfile.config?.method).toBe(DEFAULT_TRAINING_METHOD)
  })

  it('lets one new plain NEAT link press a button', () => {
    const { initialLinkWeightSize } = createHexagonoidsPlainNEATConfigOptions()
    const strongestOutput = 1 / (1 + Math.exp(-initialLinkWeightSize))
    expect(strongestOutput).toBeGreaterThan(0.75)
  })

  it('can create populations for fixed hexagonoids I/O', () => {
    for (const method of SUPPORTED_ALGORITHMS) {
      const definition = getAlgorithmDefinition(method)
      const population = definition.createPopulation(6, HEXAGONOIDS_IO)
      expect(population).toBeTruthy()
    }
  })

  it('uses cone8 x rock2 encoding with 90 inputs and 4 outputs', () => {
    expect(HEXAGONOIDS_IO.inputs).toBe(90)
    expect(HEXAGONOIDS_IO.outputs).toBe(4)
  })

  it('all definitions expose stable method metadata', () => {
    const methods = new Set(SUPPORTED_ALGORITHMS)

    for (const definition of getAlgorithmDefinitions()) {
      expect(methods.has(definition.method as SupportedAlgorithm)).toBe(true)
      expect(typeof definition.createAlgorithm).toBe('function')
      expect(typeof definition.createPopulation).toBe('function')
      expect(typeof definition.usesCPPNActivations).toBe('boolean')
    }
  })
})
