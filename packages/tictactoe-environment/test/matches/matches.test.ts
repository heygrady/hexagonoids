import {
  type Board,
  getInitialBoard,
  neatAI,
  type Player,
} from '@heygrady/tictactoe-game'
import type { StaticExecutor } from '@neat-evolution/executor'
import { createRNG } from '@neat-evolution/utils'
import { describe, expect, test } from 'vite-plus/test'

import { boardAfter, takeExam } from '../../src/exam/index.js'
import { createEnvironment } from '../../src/index.js'
import { createMover, type Mover } from '../../src/matches/createMover.js'
import { type MatchSetup, playMatch } from '../../src/matches/playMatch.js'
import { firstPosition, type Position } from '../../src/matches/positions.js'

/** A network without hidden neurons and with random weights. It plays, but not well. */
const randomNetwork = (seed: string): StaticExecutor => {
  const rng = createRNG(seed)
  const weights = Array.from({ length: 9 }, () =>
    Array.from({ length: 18 }, () => rng.gen() - 0.5)
  )
  const forward = (input: ArrayLike<number>) =>
    weights.map((row) =>
      row.reduce((sum, weight, i) => sum + weight * (input[i] ?? 0), 0)
    )
  return { forward, forwardBatch: (batch) => batch.map(forward) }
}

const everyPosition = (): [Position, Board][] => {
  const found = new Map<Position, Board>()
  const visit = (position: Position, board: Board) => {
    if (found.has(position)) return
    found.set(position, board)
    for (const square of position.free) {
      const next = position.next[square]
      if (next === undefined) throw new Error('A free square leads nowhere')
      visit(next, boardAfter(board, square, position.player))
    }
  }
  visit(firstPosition(), getInitialBoard())
  return [...found]
}

const share = (results: number[], result: number) =>
  results.filter((value) => value === result).length / results.length

/** The results of one player in many matches, from both seats. */
const playMany = (
  player: Mover,
  games: number,
  setup: Partial<MatchSetup> = {}
) =>
  Array.from({ length: games * 2 }, (_, index) =>
    playMatch([player], {
      seed: `game ${index >> 1}`,
      seat: index % 2,
      ...setup,
    })
  ).flat()

describe('firstPosition', () => {
  test('gives every position a number of its own', () => {
    const indexes = everyPosition().map(([position]) => position.index)
    expect(new Set(indexes).size).toBe(indexes.length)
    expect(Math.max(...indexes)).toBe(indexes.length - 1)
  })
})

describe('createMover', () => {
  test.each(['a', 'b'])('moves as neatAI does, network %s', (seed) => {
    const executor = randomNetwork(seed)
    const mover = createMover(executor)
    for (const [position, board] of everyPosition()) {
      if (position.result !== undefined) continue
      const [, move] = neatAI(board, position.player, { executor })
      expect(mover(position)).toEqual([move])
    }
  })

  test('takes any free square when a network gives no numbers', () => {
    const forward = () => new Array(9).fill(Number.NaN)
    const mover = createMover({ forward, forwardBatch: () => [] })
    expect(mover(firstPosition())).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8])
  })
})

describe('playMatch', () => {
  const executor = randomNetwork('a')
  const player = createMover(executor)
  const opponent = createMover(randomNetwork('b'))

  test('gives the same results for the same seed, and others for another', () => {
    const results = (name: string) =>
      Array.from({ length: 50 }, (_, index) =>
        playMatch([player, opponent], {
          seed: `${name} ${index}`,
          seat: 0,
          opponent,
        })
      )
    expect(results('one')).toEqual(results('one'))
    expect(results('two')).not.toEqual(results('one'))
  })

  test('scores each player as if it had played alone', () => {
    const match = { seed: 'match', seat: 1, opponent }
    expect(playMatch([player, opponent, player], match)).toEqual([
      ...playMatch([player], match),
      ...playMatch([opponent], match),
      ...playMatch([player], match),
    ])
  })

  test('against no opponent, loses as often as the exam says', () => {
    const { lossToRandom } = takeExam((board: Board, side: Player, options) =>
      neatAI(board, side, { ...options, executor })
    )
    const results = playMany(player, 20_000)
    expect(share(results, 0)).toBeCloseTo(lossToRandom, 2)
    expect(share(results, 0) + share(results, 0.8) + share(results, 1)).toBe(1)
  })

  test('lets a network as the opponent slip, so matches differ', () => {
    const results = new Set(playMany(player, 200, { opponent }))
    expect(results.size).toBeGreaterThan(1)
  })
})

describe('createEnvironment', () => {
  test('scores a network the same for the same random numbers', () => {
    const environment = createEnvironment()
    const executor = randomNetwork('a')
    const score = (seed: string) =>
      environment.evaluate(executor, { rng: createRNG(seed) })
    expect(environment.description).toEqual({ inputs: 18, outputs: 9 })
    expect(score('one')).toBe(score('one'))
    expect(score('one')).toBeGreaterThan(0)
    expect(score('one')).toBeLessThan(1)
  })
})
