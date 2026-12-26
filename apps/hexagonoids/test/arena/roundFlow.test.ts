import {
  createGame,
  killPlayer,
  type Round,
  startArena,
  startNextRound,
} from '@heygrady/hexagonoids-engine'
import { describe, expect, it } from 'vite-plus/test'

import {
  BOARD_MS,
  canSkipBoard,
  countdownOf,
  CRASH_MS,
  isBoardDone,
  isGameOver,
  roundStage,
} from '../../src/components/hexagonoids/arena/roundFlow'

const ME = 'player-1'

/** A game in the arena, in which the player has lost the last ship of this round. */
const afterRound = (round: number) => {
  const engine = createGame({ seed: 'flow' })
  const { state } = engine
  startArena(state, ME, 2, engine.rng)
  const earlier: Round = []
  state.rounds = Array.from({ length: round - 1 }, () => earlier)
  const player = state.players.get(ME)
  if (player === undefined) throw new Error('No player')
  player.lives = 0
  killPlayer(state, ME)
  const from = state.now
  /** Look at the clock so many milliseconds after the crash. */
  const at = <Result>(
    ms: number,
    look: (s: typeof state) => Result
  ): Result => {
    state.now = from + ms
    return look(state)
  }
  const goOn = () => startNextRound(state, ME, { x: 0, y: 1, z: 0 }, engine.rng)
  return { state, at, goOn }
}

it('shows the crash, then the board, then it counts 3, 2, 1', () => {
  const { state, at, goOn } = afterRound(1)
  expect(isGameOver(state)).toBe(false)
  expect(at(0, roundStage)).toBe('crash')
  expect(at(CRASH_MS - 1, roundStage)).toBe('crash')
  expect(at(CRASH_MS, roundStage)).toBe('board')
  expect(at(CRASH_MS + BOARD_MS - 1, isBoardDone)).toBe(false)
  expect(at(CRASH_MS + BOARD_MS, isBoardDone)).toBe(true)
  expect(countdownOf(state)).toBeNull()

  goOn()
  expect(roundStage(state)).toBe('countdown')
  expect(isBoardDone(state)).toBe(false)
  expect(isGameOver(state)).toBe(false)
  const begins = state.nextRoundAt ?? 0
  const counts = [3000, 2001, 2000, 1000, 1].map((left) =>
    countdownOf({ ...state, now: begins - left })
  )
  expect(counts).toEqual([3, 3, 2, 1, 1])
})

it('can be skipped, but not by keys that are still down from the crash', () => {
  const { state, at, goOn } = afterRound(2)
  expect(at(3999, canSkipBoard)).toBe(false)
  expect(at(4000, canSkipBoard)).toBe(true)
  goOn()
  expect(canSkipBoard(state)).toBe(false)
})

it('shows the board of the last round for as long, and with the same lock', () => {
  const { state, at } = afterRound(3)
  expect(isGameOver(state)).toBe(true)
  expect(at(CRASH_MS - 1, roundStage)).toBe('crash')
  expect(at(CRASH_MS, roundStage)).toBe('board')
  expect(at(3999, canSkipBoard)).toBe(false)
  expect(at(4000, canSkipBoard)).toBe(true)
  expect(at(CRASH_MS + BOARD_MS - 1, isBoardDone)).toBe(false)
  expect(at(CRASH_MS + BOARD_MS, isBoardDone)).toBe(true)
})

describe('a game without rounds, and a round that is on', () => {
  it('has nothing to show', () => {
    const { state } = createGame({ seed: 'flow' })
    const over = { ...state, endedAt: 0, now: 50_000 }
    expect(roundStage(over)).toBe('on')
    expect([isBoardDone(over), canSkipBoard(over)]).toEqual([false, false])
    expect([isGameOver(state), isGameOver(over)]).toEqual([false, true])
    expect(roundStage({ ...state, rounds: [[]] })).toBe('on')
  })
})
