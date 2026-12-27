import { createRNG } from '@neat-evolution/utils'
import { beforeEach, describe, expect, it } from 'vite-plus/test'

import {
  createGame,
  fireBullet,
  GLOBE_ROCKS,
  reseedGame,
  resetIdCounter,
  startPlayer,
} from '../../../src/index.js'

describe('reseedGame', () => {
  beforeEach(() => {
    resetIdCounter()
  })

  it('takes everything out, and sets the clock to zero', () => {
    const { state, rng } = createGame({ seed: 'test' })
    startPlayer(state, 'p1', rng)
    startPlayer(state, 'p2', rng)
    state.now = 5000
    for (const ship of state.ships.values()) fireBullet(state, ship, rng)
    expect(state.bullets.size).toBe(2)

    const freshRng = createRNG('new-seed')
    reseedGame(state, 'p1', freshRng)

    expect(state.bullets.size).toBe(0)
    expect(state.ships.size).toBe(1)
    expect([...state.players.keys()]).toEqual(['p1'])
    expect(state.now).toBe(0)
    expect(state.startedAt).toBe(0)
    expect(state.endedAt).toBeNull()
  })

  it('is the arena without opponents', () => {
    const { state } = createGame({ seed: 'test' })
    reseedGame(state, 'p1', createRNG('alone'))
    expect(state.mode).toBe('arena')
    expect(state.rocks.size).toBeGreaterThan(GLOBE_ROCKS)
    expect(state.rockGrowth).toBeGreaterThan(0)
  })

  it('starts a player after clearing state', () => {
    const { state } = createGame({ seed: 'test' })
    const freshRng = createRNG('seed-a')

    reseedGame(state, 'player-1', freshRng)

    expect(state.players.size).toBe(1)
    expect(state.players.has('player-1')).toBe(true)
    expect(state.ships.size).toBe(1)
  })

  it('resets ID counter for deterministic entity IDs', () => {
    const { state } = createGame({ seed: 'test' })
    const rng1 = createRNG('seed-x')

    reseedGame(state, 'p1', rng1)
    const firstShipId = Array.from(state.ships.keys())[0]

    // Reseed again — should produce the same ID because counter was reset
    const rng2 = createRNG('seed-y')
    reseedGame(state, 'p1', rng2)
    const secondShipId = Array.from(state.ships.keys())[0]

    expect(firstShipId).toBe(secondShipId)
  })
})
