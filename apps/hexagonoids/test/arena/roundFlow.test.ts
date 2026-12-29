import { WasmSimulation } from '@heygrady/hexagonoids-environment'
import { describe, expect, it } from 'vite-plus/test'

import {
  BOARD_MS,
  canSkipBoard,
  countdownOf,
  CRASH_MS,
  isGameOver,
  isRoundLeft,
  roundStage,
} from '../../src/components/hexagonoids/arena/roundFlow'

const ME = 'player-1'

/** A game in the arena, in which the player has lost the last ship of this round. */
const afterRound = (round: number, opponents = 2) => {
  const sim = WasmSimulation.create({ seed: 'flow', personId: ME })
  const { state } = sim
  sim.startArena(opponents)
  while (state.rounds.length < round - 1) {
    sim.setPlayerLives(ME, 0)
    sim.killPlayer(ME)
    sim.handle.startNextRound(0, { x: 0, y: 1, z: 0 })
    sim.syncState()
    sim.tick({}, 3000)
  }
  sim.setPlayerLives(ME, 0)
  sim.killPlayer(ME)
  const from = state.now
  /** Look at the clock so many milliseconds after the crash. */
  const at = <Result>(
    ms: number,
    look: (s: typeof state) => Result
  ): Result => {
    state.now = from + ms
    return look(state)
  }
  const goOn = () => {
    sim.handle.startNextRound(0, { x: 0, y: 1, z: 0 })
    sim.syncState()
  }
  return { state, at, goOn }
}

it('shows the crash, then the board, then it counts 3, 2, 1', () => {
  const { state, at, goOn } = afterRound(1)
  expect(isGameOver(state)).toBe(false)
  expect(at(0, roundStage)).toBe('crash')
  expect(at(CRASH_MS - 1, roundStage)).toBe('crash')
  expect(at(CRASH_MS, roundStage)).toBe('board')
  expect(at(CRASH_MS + BOARD_MS - 1, isRoundLeft)).toBe(false)
  expect(at(CRASH_MS + BOARD_MS, isRoundLeft)).toBe(true)
  expect(countdownOf(state)).toBeNull()

  goOn()
  expect(roundStage(state)).toBe('countdown')
  expect(isRoundLeft(state)).toBe(false)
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
  expect(at(CRASH_MS + BOARD_MS - 1, isRoundLeft)).toBe(false)
  expect(at(CRASH_MS + BOARD_MS, isRoundLeft)).toBe(true)
})

describe('for a player who is alone', () => {
  it('has a board after a round, like any game', () => {
    const { at } = afterRound(2, 0)
    expect(at(CRASH_MS - 1, roundStage)).toBe('crash')
    expect(at(CRASH_MS, roundStage)).toBe('board')
    expect(at(4000, canSkipBoard)).toBe(true)
    expect(at(CRASH_MS + BOARD_MS - 1, isRoundLeft)).toBe(false)
    expect(at(CRASH_MS + BOARD_MS, isRoundLeft)).toBe(true)
  })

  it('shows the globe after the last round, until the keys work again', () => {
    const { state, at } = afterRound(3, 0)
    expect(isGameOver(state)).toBe(true)
    expect(at(CRASH_MS - 1, roundStage)).toBe('crash')
    expect(at(CRASH_MS, roundStage)).toBe('globe')
    expect(at(3999, isRoundLeft)).toBe(false)
    expect(at(4000, isRoundLeft)).toBe(true)
    // The result comes by itself, so there is nothing to skip.
    expect(at(4000, canSkipBoard)).toBe(false)
  })
})

it('has nothing to show in a round', () => {
  const sim = WasmSimulation.create({ seed: 'flow', personId: ME })
  const round = { ...sim.state, rounds: [[]], now: 50_000 }
  expect(roundStage(round)).toBe('on')
  const answers = [isRoundLeft, canSkipBoard, isGameOver].map((is) => is(round))
  expect(answers).toEqual([false, false, false])
  sim.dispose()
})
