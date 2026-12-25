import type { Board, Player, PlayerFn } from '@heygrady/tictactoe-game'
import type { RNG } from '@neat-evolution/utils'

import { turnKey } from './positionValue.js'

/** The moves that a player makes on a board, each with its chance. The chances add up to 1. */
export type MoveChances = ReadonlyArray<readonly [move: number, chance: number]>

/** How a player plays: the chance of each move, for every board. */
export type Policy = (board: Board, player: Player) => MoveChances

/** The random numbers that cannot be asked one answer at a time. */
const notExact = (): never => {
  throw new Error(
    'An exact exam needs a player that draws whole numbers, not fractions'
  )
}

/**
 * Works out the chance of each move by asking a player for its move once for every answer that
 * its random numbers could give.
 * @param {PlayerFn} playerFn - The player. It may only draw whole numbers and coin flips.
 * @param {Board} board - The board to move on
 * @param {Player} player - Whose turn it is
 * @returns {MoveChances} Each possible move with its chance
 */
function askForEveryMove(
  playerFn: PlayerFn,
  board: Board,
  player: Player
): MoveChances {
  const chances = new Map<number, number>()
  // The answer to each random question of one run, and how many answers it has.
  const answers: number[] = []
  const choices: number[] = []

  do {
    let asked = 0
    let chance = 1
    const choose = (count: number): number => {
      const answer = answers[asked] ?? 0
      answers[asked] = answer
      choices[asked] = count
      asked++
      chance /= count
      return answer
    }
    const rng: RNG = {
      genIntRange: (min, max) => min + choose(max - min),
      genBool: () => choose(2) === 1,
      gen: notExact,
      genGaussian: notExact,
      derive: notExact,
      deriveInt: notExact,
      toSeed: notExact,
    }

    const [, move] = playerFn([...board], player, { rng })
    chances.set(move, (chances.get(move) ?? 0) + chance)

    // Go to the next set of answers, as an odometer does: the last question changes first.
    answers.length = asked
    while (
      answers.length > 0 &&
      (answers.at(-1) ?? 0) + 1 >= (choices[answers.length - 1] ?? 0)
    ) {
      answers.pop()
    }
    if (answers.length > 0) {
      answers.push((answers.pop() ?? 0) + 1)
    }
  } while (answers.length > 0)

  return Array.from(chances)
}

/**
 * Turns a player into the exact chances of its moves. Each board is worked out once.
 * @param {PlayerFn} playerFn - The player. It must always answer a board in the same way, apart
 * from the random numbers that it is given.
 * @returns {Policy} The chances of its moves
 */
export function toPolicy(playerFn: PlayerFn): Policy {
  const known = new Map<number, MoveChances>()
  return (board, player) => {
    const key = turnKey(board, player)
    let moves = known.get(key)
    if (moves === undefined) {
      moves = askForEveryMove(playerFn, board, player)
      known.set(key, moves)
    }
    return moves
  }
}
