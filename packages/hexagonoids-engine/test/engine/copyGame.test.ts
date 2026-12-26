import { isDeepStrictEqual } from 'node:util'

import { createRNG } from '@neat-evolution/utils'
import { beforeEach, describe, expect, it } from 'vite-plus/test'

import {
  copyGame,
  createGame,
  createOpponentPilots,
  createRulePilot,
  type EngineInstance,
  type GameCopy,
  type GameState,
  Quaternion,
  resetIdCounter,
  ROCK_LARGE_SIZE,
  spawnRock,
  startFromCopy,
  startOverseer,
  step,
} from '../../src/index.js'

const ME = 'player-1'
const TICK = 33
const KEYS = { left: true, right: false, thrust: true, fire: true }

/** Plays on with new random numbers, always the same ones. */
const goOn = (state: GameState, milliseconds: number) => {
  const rng = createRNG('go on')
  const pilots = createOpponentPilots(() => createRulePilot(rng))
  for (let ms = 0; ms < milliseconds; ms += TICK) {
    step(state, { ...pilots(state), [ME]: KEYS }, TICK, rng)
  }
}

let engine: EngineInstance

beforeEach(() => {
  resetIdCounter()
  engine = createGame({ seed: 'copy' })
  startOverseer(engine.state, ME, 10, engine.rng)
  goOn(engine.state, 10_000)
})

describe('a copy of a game', () => {
  it('stays as it is while the game goes on', () => {
    const copy = copyGame(engine.state)
    const now = structuredClone(copy)
    goOn(engine.state, 2000)
    engine.state.rounds.push([])
    expect(isDeepStrictEqual(structuredClone(copy), now)).toBe(true)
    expect(isDeepStrictEqual(copy.state, engine.state)).toBe(false)
  })

  it.each([
    ['in the same place', (copy: GameCopy) => copy],
    ['after a way to a worker', (copy: GameCopy) => structuredClone(copy)],
  ])('goes on as the game does, to the last bit, %s', (_name, send) => {
    const copy = send(copyGame(engine.state))
    const other = createGame({ seed: 'another' })
    // Each numbers its things from the same id.
    const start = (state: GameState) => {
      resetIdCounter()
      startFromCopy(state, copy)
      goOn(state, 5000)
    }
    start(other.state)
    start(engine.state)
    expect(other.state.now).toBeGreaterThan(15_000)
    expect(isDeepStrictEqual(other.state, engine.state)).toBe(true)
    const [ship] = other.state.ships.values()
    expect(ship?.orientation).toBeInstanceOf(Quaternion)
  })

  it('can start more than one game', () => {
    const copy = copyGame(engine.state)
    const [first, second] = [createGame(), createGame()]
    startFromCopy(first.state, copy)
    goOn(first.state, 2000)
    startFromCopy(second.state, copy)
    expect(isDeepStrictEqual(second.state, copy.state)).toBe(true)
  })

  it('never gives an id twice, also in a worker that has given none', () => {
    const copy = copyGame(engine.state)
    resetIdCounter()
    startFromCopy(engine.state, copy)
    const { state, rng } = engine
    const before = state.rocks.size
    for (let i = 0; i < 100; i++) {
      spawnRock(state, { x: 0, y: 1, z: 0 }, ROCK_LARGE_SIZE, rng)
    }
    // One with a known id would take the place of another.
    expect(state.rocks.size).toBe(before + 100)
  })
})
