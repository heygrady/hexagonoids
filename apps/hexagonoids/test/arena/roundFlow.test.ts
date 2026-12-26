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
  canSkipToNextRound,
  countdownOf,
  CRASH_MS,
  isGameOver,
  isTimeForNextRound,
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
  expect(at(0, roundStage)).toBe('crash')
  expect(at(CRASH_MS - 1, roundStage)).toBe('crash')
  expect(at(CRASH_MS, roundStage)).toBe('board')
  expect(at(CRASH_MS + BOARD_MS - 1, isTimeForNextRound)).toBe(false)
  expect(at(CRASH_MS + BOARD_MS, isTimeForNextRound)).toBe(true)
  expect(countdownOf(state)).toBeNull()

  goOn()
  expect(roundStage(state)).toBe('countdown')
  expect(isTimeForNextRound(state)).toBe(false)
  const begins = state.nextRoundAt ?? 0
  const counts = [3000, 2001, 2000, 1000, 1].map((left) =>
    countdownOf({ ...state, now: begins - left })
  )
  expect(counts).toEqual([3, 3, 2, 1, 1])
})

it('can be skipped, but not by keys that are still down from the crash', () => {
  const { state, at, goOn } = afterRound(2)
  expect(at(3999, canSkipToNextRound)).toBe(false)
  expect(at(4000, canSkipToNextRound)).toBe(true)
  goOn()
  expect(canSkipToNextRound(state)).toBe(false)
})

it('stays on the board after the last round', () => {
  const { at } = afterRound(3)
  expect(at(CRASH_MS - 1, isGameOver)).toBe(false)
  expect(at(CRASH_MS, isGameOver)).toBe(true)
  const later = CRASH_MS + BOARD_MS * 10
  expect(at(later, roundStage)).toBe('board')
  expect(at(later, isTimeForNextRound)).toBe(false)
  expect(at(later, canSkipToNextRound)).toBe(false)
})

describe('a game without rounds, and a round that is on', () => {
  it('has nothing to show', () => {
    const { state } = createGame({ seed: 'flow' })
    expect(roundStage({ ...state, endedAt: 0, now: 5000 })).toBe('on')
    expect(isGameOver({ ...state, endedAt: 0, now: 5000 })).toBe(false)
    expect(roundStage({ ...state, rounds: [[]] })).toBe('on')
  })
})
