import type { RNG } from '@neat-evolution/utils'
import { beforeEach, describe, expect, it } from 'vite-plus/test'
import {
  createOpponentPilots,
  createRulePilot,
  defaultGameState,
  defaultPlayerState,
  defaultShipState,
  type GameState,
  HOME,
  type PilotHabits,
  rollHabits,
  unitPointToQuaternion,
  Vector3,
} from '../../src/index.js'
import { createTestRng } from '../helpers/createTestRng.js'

const DEG = Math.PI / 180

const STEADY: PilotHabits = {
  reaction: 100,
  aimError: 0,
  steadiness: 3 * DEG,
  trigger: 1,
  keepAway: 10 * DEG,
  nerve: 1.8,
  cruise: 10 * DEG,
}

let state: GameState
let rng: RNG

beforeEach(() => {
  rng = createTestRng()
  const shipPos = { x: 0, y: 1, z: 0 }
  state = {
    ...defaultGameState,
    world: HOME,
    ships: new Map([
      [
        's-p',
        {
          ...defaultShipState,
          id: 's-p',
          playerId: 'p',
          orientation: unitPointToQuaternion(shipPos.x, shipPos.y, shipPos.z),
          x: shipPos.x,
          y: shipPos.y,
          z: shipPos.z,
          angularVelocity: Vector3.Zero(),
        },
      ],
    ]),
    rocks: new Map(),
    bullets: new Map(),
    players: new Map([
      [
        'p',
        {
          ...defaultPlayerState,
          id: 'p',
          opponent: false,
          alive: true,
          shipId: 's-p',
        },
      ],
    ]),
    rounds: [],
  }
})

describe('createRulePilot', () => {
  it('lets go of all keys without a ship', () => {
    const keys = createRulePilot(rng, STEADY).fly(state, 'nobody')
    expect(Object.values(keys)).toEqual([false, false, false, false])
  })
})

describe('rollHabits', () => {
  it('gives every pilot its own', () => {
    const habits = Array.from({ length: 10 }, () => rollHabits(rng))
    for (const key of Object.keys(STEADY) as (keyof PilotHabits)[]) {
      expect(new Set(habits.map((h) => h[key])).size).toBe(10)
    }
  })
})

describe('createOpponentPilots', () => {
  it('flies the opponents and nobody else, with new pilots in a new game', () => {
    let pilots = 0
    const flyOpponents = createOpponentPilots(() => {
      pilots++
      return createRulePilot(rng)
    })
    expect(flyOpponents(state)).toEqual({})

    for (let i = 1; i <= 3; i++) {
      const id = `opponent-${i}`
      state.players.set(id, {
        ...defaultPlayerState,
        id,
        opponent: true,
        alive: true,
      })
    }
    expect(Object.keys(flyOpponents(state))).toHaveLength(3)
    flyOpponents(state)
    expect(pilots).toBe(3)

    state.now += 1000
    state.players.delete('opponent-3')
    state.startedAt = state.now
    flyOpponents(state)
    expect(pilots).toBe(5)
  })
})
