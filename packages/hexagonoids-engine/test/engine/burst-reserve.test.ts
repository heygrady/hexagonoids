import { beforeEach, describe, expect, it } from 'vite-plus/test'
import { bringInOpponent } from '../../src/features/engine/arena/arenaGame.js'
import {
  advanceGameTime,
  BURST_COOLDOWN_EMPTY,
  BURST_COOLDOWN_FULL,
  BURST_COOLDOWN_Q1,
  BURST_COOLDOWN_Q2,
  BURST_COOLDOWN_Q3,
  BURST_SHOT_COST,
  BURST_SMALL_ROCK_GAIN,
  burstCooldownMs,
  copyGame,
  createGame,
  fireBullet,
  handleCollisions,
  killPlayer,
  regeneratePlayer,
  resetIdCounter,
  ROCK_LARGE_SIZE,
  ROCK_MEDIUM_SIZE,
  ROCK_SMALL_SIZE,
  SHIP_REGENERATION_WAIT_PERIOD,
  spawnBullet,
  spawnRock,
  spawnShip,
  startArena,
  startFromCopy,
  startPlayer,
} from '../../src/index.js'
import { createTestRng } from '../helpers/createTestRng.js'
import { pointFromLatLng } from '../helpers/points.js'

describe('burst reserve', () => {
  beforeEach(() => {
    resetIdCounter()
  })

  it('starts full on fresh player and refills on regeneration', () => {
    const engine = createGame({ seed: 'burst-start' })
    const rng = createTestRng()
    startPlayer(engine.state, 'p1', rng)

    const player = engine.state.players.get('p1')
    expect(player).toBeDefined()
    if (!player) return
    expect(player.burst).toBe(1)

    player.burst = 0.2
    killPlayer(engine.state, 'p1')
    advanceGameTime(engine.state, SHIP_REGENERATION_WAIT_PERIOD + 10)
    regeneratePlayer(engine.state, 'p1', rng)
    expect(player.burst).toBe(1)
  })

  it('returns the expected tiered cooldowns across all burst levels', () => {
    expect(burstCooldownMs(0)).toBe(BURST_COOLDOWN_EMPTY)
    expect(burstCooldownMs(-0.1)).toBe(BURST_COOLDOWN_EMPTY)
    expect(burstCooldownMs(0.01)).toBe(BURST_COOLDOWN_Q1)
    expect(burstCooldownMs(0.25)).toBe(BURST_COOLDOWN_Q1)
    expect(burstCooldownMs(0.26)).toBe(BURST_COOLDOWN_Q2)
    expect(burstCooldownMs(0.5)).toBe(BURST_COOLDOWN_Q2)
    expect(burstCooldownMs(0.51)).toBe(BURST_COOLDOWN_Q3)
    expect(burstCooldownMs(0.75)).toBe(BURST_COOLDOWN_Q3)
    expect(burstCooldownMs(0.76)).toBe(BURST_COOLDOWN_FULL)
    expect(burstCooldownMs(1)).toBe(BURST_COOLDOWN_FULL)
  })

  it('drains 1/18 per shot, hits zero cleanly on shot 18, and still fires slowly when empty', () => {
    const engine = createGame({ seed: 'burst-drain' })
    const rng = createTestRng()
    startPlayer(engine.state, 'p1', rng)
    const player = engine.state.players.get('p1')
    expect(player?.shipId).toBeTruthy()
    if (!player || !player.shipId) return
    const ship = engine.state.ships.get(player.shipId)
    expect(ship).toBeDefined()
    if (!ship) return

    // Shot 1
    expect(fireBullet(engine.state, ship, rng)).not.toBeNull()
    expect(player.burst).toBeCloseTo(1 - BURST_SHOT_COST, 6)

    // Shots 2..18 respecting tiered cooldown
    for (let i = 2; i <= 18; i++) {
      const cd = burstCooldownMs(player.burst)
      advanceGameTime(engine.state, cd - 1)
      expect(fireBullet(engine.state, ship, rng)).toBeNull()
      advanceGameTime(engine.state, 1)
      expect(fireBullet(engine.state, ship, rng)).not.toBeNull()
    }
    expect(player.burst).toBe(0)

    // Empty reserve: 750ms cooldown, never soft-locked
    advanceGameTime(engine.state, BURST_COOLDOWN_EMPTY - 1)
    expect(fireBullet(engine.state, ship, rng)).toBeNull()
    advanceGameTime(engine.state, 1)
    expect(fireBullet(engine.state, ship, rng)).not.toBeNull()
    expect(player.burst).toBe(0)
  })

  it('refills 0.25 on small rock kill (capped at 1) and ignores large/medium rocks', () => {
    const engine = createGame({ seed: 'burst-refill' })
    const rng = createTestRng()
    startPlayer(engine.state, 'p1', rng)
    const player = engine.state.players.get('p1')
    if (!player || !player.shipId) return
    const ship = engine.state.ships.get(player.shipId)
    if (!ship) return

    player.burst = 0.2

    const large = spawnRock(
      engine.state,
      pointFromLatLng(0, 0),
      ROCK_LARGE_SIZE,
      rng
    )
    const b1 = spawnBullet(engine.state, ship, rng)
    handleCollisions(
      engine.state,
      [
        {
          a: { id: b1.id, type: 'bullet' },
          b: { id: large.id, type: 'rock' },
          type: 'bullet-rock',
        },
      ],
      rng
    )
    expect(player.burst).toBeCloseTo(0.2, 6)

    const med = spawnRock(
      engine.state,
      pointFromLatLng(0, 0),
      ROCK_MEDIUM_SIZE,
      rng
    )
    const b2 = spawnBullet(engine.state, ship, rng)
    handleCollisions(
      engine.state,
      [
        {
          a: { id: b2.id, type: 'bullet' },
          b: { id: med.id, type: 'rock' },
          type: 'bullet-rock',
        },
      ],
      rng
    )
    expect(player.burst).toBeCloseTo(0.2, 6)

    const small1 = spawnRock(
      engine.state,
      pointFromLatLng(0, 0),
      ROCK_SMALL_SIZE,
      rng
    )
    const b3 = spawnBullet(engine.state, ship, rng)
    handleCollisions(
      engine.state,
      [
        {
          a: { id: b3.id, type: 'bullet' },
          b: { id: small1.id, type: 'rock' },
          type: 'bullet-rock',
        },
      ],
      rng
    )
    expect(player.burst).toBeCloseTo(0.2 + BURST_SMALL_ROCK_GAIN, 6)

    // Cap at 1.0
    player.burst = 0.9
    const small2 = spawnRock(
      engine.state,
      pointFromLatLng(0, 0),
      ROCK_SMALL_SIZE,
      rng
    )
    const b4 = spawnBullet(engine.state, ship, rng)
    handleCollisions(
      engine.state,
      [
        {
          a: { id: b4.id, type: 'bullet' },
          b: { id: small2.id, type: 'rock' },
          type: 'bullet-rock',
        },
      ],
      rng
    )
    expect(player.burst).toBe(1)
  })

  it('preserves burst reserve across copyGame / startFromCopy', () => {
    const engine = createGame({ seed: 'burst-copy' })
    const rng = createTestRng()
    startPlayer(engine.state, 'p1', rng)
    const player = engine.state.players.get('p1')
    if (!player) return
    player.burst = 0.42

    const copy = copyGame(engine.state)
    player.burst = 0.99
    startFromCopy(engine.state, copy)
    expect(engine.state.players.get('p1')?.burst).toBeCloseTo(0.42, 6)
  })

  it('resets burst reserve to 1 on every new ship spawn and arena opponent respawn', () => {
    const engine = createGame({ seed: 'burst-arena-respawn' })
    const rng = createTestRng()
    startArena(engine.state, 'p1', 1, rng)

    const p1 = engine.state.players.get('p1')
    expect(p1).toBeDefined()
    if (!p1) return
    p1.burst = 0.1
    spawnShip(engine.state, 'p1', pointFromLatLng(0, 0), rng)
    expect(p1.burst).toBe(1)

    const opponent = [...engine.state.players.values()].find(
      (p) => p.id !== 'p1'
    )
    expect(opponent).toBeDefined()
    if (!opponent) return
    opponent.burst = 0.05
    bringInOpponent(engine.state, opponent, rng)
    expect(opponent.burst).toBe(1)
  })
})
