import {
  type Board,
  checkState,
  getInitialBoard,
  getValidMoves,
  heuristicAI,
  minimaxAI,
  neatAI,
  type Player,
  type PlayerFn,
  type PlayerOptions,
  randomAI,
  simpleAI,
} from '@heygrady/tictactoe-game'
import type { StaticExecutor } from '@neat-evolution/executor'
import { createRNG } from '@neat-evolution/utils'
import { describe, expect, test } from 'vite-plus/test'

import {
  moveValue,
  perfectMover,
  playEveryGame,
  positionValue,
  randomMover,
  takeExam,
  toPolicy,
} from '../../src/exam/index.js'

/** Takes any free square. */
const anySquare: PlayerFn = (board, player, options) => {
  const moves = getValidMoves(board)
  const move = moves[options?.rng?.genIntRange(0, moves.length) ?? 0] ?? 0
  const next: Board = [...board]
  next[move] = player
  return [next, move, 1]
}

/** Takes the first free square, so every reply of the opponent is easy to follow. */
const firstSquare: PlayerFn = (board, player) => {
  const move = getValidMoves(board)[0] ?? 0
  const next: Board = [...board]
  next[move] = player
  return [next, move, 1]
}

const network = (outputs: number[]): StaticExecutor => ({
  forward: () => outputs,
  forwardBatch: (batch) => batch.map(() => outputs),
})

/** Plays one real game, and gives the winner. */
const playGame = (
  first: PlayerFn,
  second: PlayerFn,
  options: PlayerOptions
): Player | null => {
  let board = getInitialBoard()
  let player: Player = 1
  while (true) {
    ;[board] = (player === 1 ? first : second)(board, player, options)
    const [isWin, isDraw, winner] = checkState(board)
    if (isWin || isDraw) return winner
    player = player === 1 ? -1 : 1
  }
}

/** The share of real, played games that a player loses against an opponent, over both sides. */
const playedLosses = (
  player: PlayerFn,
  opponent: PlayerFn,
  games: number
): number => {
  const rng = createRNG('played games')
  let losses = 0
  for (let i = 0; i < games; i++) {
    if (playGame(player, opponent, { rng }) === -1) losses++
    if (playGame(opponent, player, { rng }) === 1) losses++
  }
  return losses / (2 * games)
}

describe('toPolicy', () => {
  test('gives every move of a random player its chance', () => {
    const policy = toPolicy(anySquare)
    const moves = policy([1, -1, 1, 0, -1, 0, 0, 0, 0], 1)

    expect(moves.map(([move]) => move)).toEqual([3, 5, 6, 7, 8])
    for (const [, chance] of moves) expect(chance).toBeCloseTo(1 / 5)
  })

  test('follows a player that asks for more than one random number', () => {
    // With one threat to block, `randomAI` blocks half the time and else takes any square.
    const moves = new Map(toPolicy(randomAI)([1, 1, 0, 0, -1, 0, 0, 0, 0], -1))

    expect(moves.get(2)).toBeCloseTo(1 / 2 + 1 / 2 / 6)
    expect(moves.get(8)).toBeCloseTo(1 / 2 / 6)
    const total = [...moves.values()].reduce((sum, chance) => sum + chance, 0)
    expect(total).toBeCloseTo(1)
  })

  test('finds all moves of a network that likes three squares equally', () => {
    const executor = network([0, 5, 0, 5, 0, 0, 0, 5, 0])
    const policy = toPolicy((board, player, options) =>
      neatAI(board, player, { ...options, executor })
    )

    expect(policy(getInitialBoard(), 1)).toEqual([
      [1, 1 / 3],
      [3, 1 / 3],
      [7, 1 / 3],
    ])
  })

  test('refuses a player that draws fractions', () => {
    const fractions = toPolicy((board, player, options) => {
      options?.rng?.gen()
      return firstSquare(board, player)
    })
    expect(() => fractions(getInitialBoard(), 1)).toThrow('whole numbers')
  })
})

describe('positionValue', () => {
  test('knows that the game is a draw with perfect play', () => {
    expect(positionValue(getInitialBoard(), 1)).toBe(0)
    for (const move of getValidMoves(getInitialBoard())) {
      expect(moveValue(getInitialBoard(), move, 1)).toBe(0)
    }
  })

  test('knows the classic trap of two opposite corners', () => {
    // 1 holds two opposite corners and -1 the middle. A corner now loses, an edge holds.
    const board: Board = [1, 0, 0, 0, -1, 0, 0, 0, 1]
    expect(positionValue(board, -1)).toBe(0)
    for (const corner of [2, 6]) expect(moveValue(board, corner, -1)).toBe(-1)
    for (const edge of [1, 3, 5, 7]) expect(moveValue(board, edge, -1)).toBe(0)
  })

  test('knows a won and a lost position', () => {
    const board: Board = [1, 1, 0, -1, -1, 0, 0, 0, 0]
    expect(positionValue(board, 1)).toBe(1)
    expect(positionValue(board, -1)).toBe(1)
    expect(positionValue([1, 1, 1, -1, -1, 0, 0, 0, 0], -1)).toBe(-1)
  })
})

describe('playEveryGame', () => {
  test('gives the known chances for two players that move at random', () => {
    // 737/1260, 8/63 and 121/420 are the published chances for tic-tac-toe at random.
    const result = playEveryGame(randomMover, randomMover)
    expect(result.firstWins).toBeCloseTo(737 / 1260, 10)
    expect(result.draw).toBeCloseTo(8 / 63, 10)
    expect(result.secondWins).toBeCloseTo(121 / 420, 10)
  })

  test('ends in a draw between two perfect players', () => {
    const result = playEveryGame(perfectMover, perfectMover)
    expect(result.draw).toBeCloseTo(1, 10)
    expect(result.firstWins).toBe(0)
    expect(result.secondWins).toBe(0)
  })

  test('can start from any board', () => {
    const board: Board = [1, 1, 0, -1, -1, 0, 0, 0, 0]
    const result = playEveryGame(perfectMover, randomMover, board)
    expect(result.firstWins).toBeCloseTo(1, 10)
  })
})

describe('takeExam', () => {
  test('a random mover loses as often as the known chances say', () => {
    const {
      lossToRandom,
      lossToRandomAsFirst,
      lossToRandomAsSecond,
      scoreAgainstRandom,
    } = takeExam(anySquare)
    expect(lossToRandomAsFirst).toBeCloseTo(121 / 420, 10)
    expect(lossToRandomAsSecond).toBeCloseTo(737 / 1260, 10)
    expect(lossToRandom).toBeCloseTo((121 / 420 + 737 / 1260) / 2, 10)
    expect(scoreAgainstRandom).toBeCloseTo(0.5, 10)
  })

  test('minimaxAI never loses and never makes a mistake', () => {
    const result = takeExam(minimaxAI)
    expect(result.lossToRandom).toBe(0)
    expect(result.lossToPerfect).toBe(0)
    expect(result.blunders).toBe(0)
    expect(result.positions).toBeGreaterThan(0)
  })

  test.each<[string, PlayerFn]>([
    ['simpleAI', simpleAI],
    ['heuristicAI', heuristicAI],
    ['randomAI', randomAI],
    ['the first free square', firstSquare],
  ])('agrees with 20,000 real games of %s', (_name, player) => {
    const games = 10_000
    const { lossToRandom, lossToPerfect } = takeExam(player)
    // Four standard errors of a share, at its widest.
    const margin = 4 * Math.sqrt(0.25 / (2 * games))

    const toRandom = playedLosses(player, anySquare, games)
    expect(Math.abs(toRandom - lossToRandom)).toBeLessThan(margin)
    // Not `minimaxAI`: that one opens only in a corner.
    const perfect: PlayerFn = (board: Board, side: Player, options) => {
      const moves = perfectMover(board, side)
      const pick = options?.rng?.genIntRange(0, moves.length) ?? 0
      const move = moves[pick]?.[0] ?? 0
      const next: Board = [...board]
      next[move] = side
      return [next, move, 1]
    }
    const toPerfect = playedLosses(player, perfect, games)
    expect(Math.abs(toPerfect - lossToPerfect)).toBeLessThan(margin)
  })

  test('counts a mistake only where the position gets worse', () => {
    // It takes squares 0, 1, 2 in order, so as first player it only fails when it is blocked.
    const result = takeExam(firstSquare)
    expect(result.blunders).toBeGreaterThan(0)
    expect(result.blunders).toBeLessThan(result.positions)
    expect(result.lossToRandomAsFirst).toBeLessThan(result.lossToRandomAsSecond)
  })
})
