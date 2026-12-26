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
          rng.derive(`game:${game}`).toSeed(),
          sprinkler
        ).score
    )
    const score = new HexagonoidsEnvironment({ games }).evaluate(sprinkler, {
      rng,
    })

    expect(score).toBeGreaterThan(0)
    expect(score).toBe(points.reduce((sum, x) => sum + x, 0) / games)
  })

  it('flies another game each time, also in a training session', () => {
    // A session gives each evaluation a seed that another random number generator made.
    const rng = createRNG(createRNG('session').derive('evaluation').toSeed())
    const maxTicks = 200
    const seen: number[] = []
    const watcher: StaticExecutor = {
      forward: (inputs) => {
        const rocks = Array.from(inputs).slice(2, 66)
        seen.push(rocks.reduce((sum, x) => sum + x, 0))
        return [0, 0, 0, 0]
      },
      forwardBatch: () => [],
    }
    new HexagonoidsEnvironment({ games: 8, maxTicks }).evaluate(watcher, {
      rng,
    })

    expect(seen).toHaveLength(8 * maxTicks)
    const flights = Array.from({ length: 8 }, (_, game) =>
      seen.slice(game * maxTicks, (game + 1) * maxTicks).join()
    )
    expect(new Set(flights).size).toBe(8)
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
