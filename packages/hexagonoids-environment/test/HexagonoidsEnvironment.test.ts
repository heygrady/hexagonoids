import type { StaticExecutor } from '@neat-evolution/executor'
import { createRNG } from '@neat-evolution/utils'
import { describe, expect, it } from 'vite-plus/test'

import { createEnvironment } from '../src/createEnvironment.js'
import { INPUT_COUNT } from '../src/encoding/layout.js'
import { scoreTogether } from '../src/evaluation/flyTogether.js'
import { GOAL_NAMES, GOALS } from '../src/evaluation/goals.js'
import { flyForGoal } from '../src/evaluation/simulateGame.js'
import { HexagonoidsEnvironment } from '../src/HexagonoidsEnvironment.js'
import {
  setAcceleratedRunner,
  tryAutoLoadNodeRunner,
} from '../src/native/registry.js'

const presses = (outputs: number[]): StaticExecutor => {
  const forward = () => outputs
  return { forward, forwardBatch: (batch) => batch.map(forward) }
}
/** Flies, turns and fires all the time, and so hits something now and then. */
const sprinkler = presses([1, 1, 0, 1])

describe('HexagonoidsEnvironment', () => {
  it('says how many numbers go in and come out', () => {
    expect(createEnvironment(undefined).description).toEqual({
      inputs: INPUT_COUNT,
      outputs: 4,
    })
  })

  it.each(GOAL_NAMES)('scores a flight for the goal of a %s', (goal) => {
    const games = 5
    const rng = createRNG('score')
    const flights = Array.from({ length: games }, (_, game) =>
      flyForGoal(sprinkler, GOALS[goal], rng.derive(`game:${game}`).toSeed())
    )
    const score = new HexagonoidsEnvironment({ goal, games }).evaluate(
      sprinkler,
      { rng }
    )

    expect(score).toBeGreaterThan(0)
    expect(score).toBe(flights.reduce((sum, x) => sum + x, 0) / games)
  })

  it('scores networks that fly together, each for its own flights', () => {
    setAcceleratedRunner(null)
    try {
      const rng = createRNG('group')
      const group = [sprinkler, presses([0, 0, 0, 0]), sprinkler]
      const config = { goal: 'generalist', games: 4 } as const
      const scores = new HexagonoidsEnvironment(config).evaluateGroup(group, {
        rng,
      })

      expect(scores).toEqual(
        scoreTogether(group, GOALS.generalist, config.games, rng.toSeed())
      )
      expect(scores[0]).toBeGreaterThan(0)
      expect(scores[1]).toBe(0)
    } finally {
      tryAutoLoadNodeRunner('auto')
    }
  })

  it('flies another game each time, also in a training session', () => {
    // A session gives each evaluation a seed that another random number generator made.
    const rng = createRNG(createRNG('session').derive('evaluation').toSeed())
    // An agent looks at every 33 ms step (DECISION_PERIOD = 30). Nothing hits a ship that early.
    const looks = 30
    const seen: number[] = []
    const watcher: StaticExecutor = {
      forward: (inputs) => {
        seen.push(Array.from(inputs).reduce((sum, x) => sum + x, 0))
        return [0, 0, 0, 0]
      },
      forwardBatch: () => [],
    }
    new HexagonoidsEnvironment({ games: 8, maxTicks: looks }).evaluate(
      watcher,
      {
        rng,
      }
    )

    expect(seen).toHaveLength(8 * looks)
    const flights = Array.from({ length: 8 }, (_, game) =>
      seen.slice(game * looks, (game + 1) * looks).join()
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
    const options = { goal: 'hunter', games: 2, maxTicks: 200 } as const
    const environment = new HexagonoidsEnvironment(options)

    expect(environment.toFactoryOptions()).toEqual(options)
    expect(createEnvironment(options).toFactoryOptions()).toEqual(options)
  })
})
