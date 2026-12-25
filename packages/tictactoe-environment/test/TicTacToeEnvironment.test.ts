import type { StaticExecutor } from '@neat-evolution/executor'
import { createRNG } from '@neat-evolution/utils'
import { beforeEach, describe, expect, test } from 'vite-plus/test'

import { TicTacToeEnvironment } from '../src/TicTacToeEnvironment.js'

// A network that likes every square equally.
const mockExecutor = (): StaticExecutor => ({
  forward: () => Array(9).fill(0.1),
  forwardBatch: (batch) => batch.map(() => Array(9).fill(0.1)),
})

describe('TicTacToeEnvironment', () => {
  let environment: TicTacToeEnvironment

  beforeEach(() => {
    environment = new TicTacToeEnvironment()
  })

  test('should have correct description', () => {
    expect(environment.description).toEqual({ inputs: 18, outputs: 9 })
    expect(environment.isAsync).toBe(false)
  })

  describe('evaluateGroup', () => {
    test('should throw an error if not exactly two executors are provided', () => {
      const execA = mockExecutor()
      expect(() => environment.evaluateGroup([])).toThrow(
        'A match has 2 players, but this one got 0.'
      )
      expect(() => environment.evaluateGroup([execA])).toThrow(
        'A match has 2 players, but this one got 1.'
      )
      expect(() => environment.evaluateGroup([execA, execA, execA])).toThrow(
        'A match has 2 players, but this one got 3.'
      )
    })

    test('should evaluate a single match between two executors', () => {
      const execA = mockExecutor()
      const execB = mockExecutor()

      const scores = environment.evaluateGroup([execA, execB])
      expect(scores).toHaveLength(2)

      // With uniform probability executors (low decisiveness):
      // - Entropy is maximum (log2(9) ≈ 3.17)
      // - Decisiveness = 0
      // - Move scores ≈ validProbMass * 0.5
      // - These low confidence scores get weighted and reduce the game outcome scores
      // Scores should be in valid range (can be negative for losses, positive for wins)
      expect(scores[0]).toBeDefined()
      expect(scores[1]).toBeDefined()
      expect(scores[0]).toBeGreaterThan(-1) // Worst case: loss with low confidence
      expect(scores[1]).toBeGreaterThan(-1)
      expect(scores[0]).toBeLessThan(5) // Best case: win with perfect confidence
      expect(scores[1]).toBeLessThan(5)
    })

    test('takes its random numbers from the context', () => {
      const executor = mockExecutor()
      const scores = (seed: string) => ({
        alone: environment.evaluate(executor, { rng: createRNG(seed) }),
        match: environment.evaluateGroup([executor, executor], {
          rng: createRNG(seed),
        }),
      })

      expect(scores('a')).toEqual(scores('a'))
      expect(scores('b').alone).not.toBe(scores('a').alone)
    })
  })
})
