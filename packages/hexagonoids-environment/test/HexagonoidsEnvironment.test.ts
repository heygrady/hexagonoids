import type { StaticExecutor } from '@neat-evolution/executor'
import { createRNG } from '@neat-evolution/utils'
import { describe, expect, it } from 'vite-plus/test'

import { createNeatAgent } from '../src/agents/neatAgent.js'
import { createEnvironment } from '../src/createEnvironment.js'
import { INPUT_COUNT } from '../src/encoding/encodingPresets.js'
import { simulateGame } from '../src/evaluation/simulateGame.js'
import { HexagonoidsEnvironment } from '../src/HexagonoidsEnvironment.js'

const presses = (outputs: number[]): StaticExecutor => {
  const forward = () => outputs
  return { forward, forwardBatch: (batch) => batch.map(forward) }
}
/** Turns and fires all the time, and so hits something now and then. */
const sprinkler = presses([0, 1, 0, 1])

describe('HexagonoidsEnvironment', () => {
  it('says how many numbers go in and come out', () => {
    expect(createEnvironment(undefined).description).toEqual({
      inputs: INPUT_COUNT,
      outputs: 4,
    })
  })

  it('scores a network with its points until the first crash', () => {
    const games = 5
    const rng = createRNG('score')
    const points = Array.from(
      { length: games },
      (_, game) =>
        simulateGame(
          createNeatAgent(),
          { spareShips: 0 },
          `${rng.toSeed()}:${game}`,
          sprinkler
        ).score
    )
    const score = new HexagonoidsEnvironment({ games }).evaluate(sprinkler, {
      rng,
    })

    expect(score).toBeGreaterThan(0)
    expect(score).toBe(points.reduce((sum, x) => sum + x, 0) / games)
  })

  it('gives nothing to a network that hits nothing', () => {
    const score = new HexagonoidsEnvironment({ games: 2 }).evaluate(
      presses([1, 0, 0, 0])
    )
    expect(score).toBe(0)
  })

  it('plays the same games for the same random numbers', () => {
    const environment = new HexagonoidsEnvironment({ games: 3 })
    const evaluate = (seed: string) =>
      environment.evaluate(sprinkler, { rng: createRNG(seed) })

    expect(evaluate('a')).toBe(evaluate('a'))
    expect(evaluate('b')).not.toBe(evaluate('a'))
  })

  it('can be made again in a worker from its options', () => {
    const options = { games: 2, maxTicks: 200 }
    const environment = new HexagonoidsEnvironment(options)

    expect(environment.toFactoryOptions()).toEqual(options)
    expect(createEnvironment(options).toFactoryOptions()).toEqual(options)
  })
})
