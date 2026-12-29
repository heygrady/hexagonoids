import { beforeEach, describe, expect, it } from 'vite-plus/test'
import {
  advanceGameTime,
  ARENA_RETURN_PERIOD,
  BURST_PAUSE_EMPTY,
  BURST_PAUSE_Q1,
  BURST_PAUSE_Q2,
  BURST_PAUSE_Q3,
  BURST_SHIP_KILL_GAIN,
  BURST_SHOT_COST,
  BURST_SMALL_ROCK_GAIN,
  burstPauseMs,
  burstShotLimit,
  copyGame,
  createGame,
  FIRE_COOLDOWN,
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
  startNextRound,
  startPlayer,
  step,
} from '../../src/index.js'
import { createTestRng } from '../helpers/createTestRng.js'
import { pointFromLatLng } from '../helpers/points.js'

describe('burst reserve', () => {
  beforeEach(() => {
    resetIdCounter()
  })

  it('starts full with default fireWait and resets on regeneration', () => {
    const engine = createGame({ seed: 'burst-start' })
    const rng = createTestRng()
    startPlayer(engine.state, 'p1', rng)

    const player = engine.state.players.get('p1')
    expect(player).toBeDefined()
    if (!player) return
    expect(player.burst).toBe(1)
    expect(player.burstShots).toBe(0)
    expect(player.fireWait).toBe(FIRE_COOLDOWN)

    player.burst = 0.2
    player.burstShots = 2
    player.fireWait = BURST_PAUSE_Q1
    killPlayer(engine.state, 'p1')
    advanceGameTime(engine.state, SHIP_REGENERATION_WAIT_PERIOD + 10)
    regeneratePlayer(engine.state, 'p1', rng)
    expect(player.burst).toBe(1)
    expect(player.burstShots).toBe(0)
    expect(player.fireWait).toBe(FIRE_COOLDOWN)
  })

  it('returns the expected shot limits and burst pauses across all tiers', () => {
    expect(burstShotLimit(1)).toBe(0)
    expect(burstShotLimit(0.76)).toBe(0)
    expect(burstShotLimit(0.75)).toBe(3)
    expect(burstShotLimit(0.51)).toBe(3)
    expect(burstShotLimit(0.5)).toBe(2)
    expect(burstShotLimit(0.26)).toBe(2)
    expect(burstShotLimit(0.25)).toBe(1)
    expect(burstShotLimit(0)).toBe(1)

    expect(burstPauseMs(1)).toBe(FIRE_COOLDOWN)
    expect(burstPauseMs(0.76)).toBe(FIRE_COOLDOWN)
    expect(burstPauseMs(0.75)).toBe(BURST_PAUSE_Q3)
    expect(burstPauseMs(0.51)).toBe(BURST_PAUSE_Q3)
    expect(burstPauseMs(0.5)).toBe(BURST_PAUSE_Q2)
    expect(burstPauseMs(0.26)).toBe(BURST_PAUSE_Q2)
    expect(burstPauseMs(0.25)).toBe(BURST_PAUSE_Q1)
    expect(burstPauseMs(0.01)).toBe(BURST_PAUSE_Q1)
    expect(burstPauseMs(0)).toBe(BURST_PAUSE_EMPTY)
  })

  it('fires unlimited 150ms spray above 75%, then tiered bursts with pauses down to 750ms at 0%', () => {
    const engine = createGame({ seed: 'burst-tiers' })
    const rng = createTestRng()
    startPlayer(engine.state, 'p1', rng)
    const player = engine.state.players.get('p1')
    const ship = player?.shipId
      ? engine.state.ships.get(player.shipId)
      : undefined
    expect(player).toBeDefined()
    expect(ship).toBeDefined()
    if (!player || !ship) return

    // >75%: continuous spray at fixed FIRE_COOLDOWN (150ms)
    player.burst = 0.95
    expect(fireBullet(engine.state, ship, rng)).not.toBeNull()
    expect(player.fireWait).toBe(FIRE_COOLDOWN)
    advanceGameTime(engine.state, FIRE_COOLDOWN - 1)
    expect(fireBullet(engine.state, ship, rng)).toBeNull()
    advanceGameTime(engine.state, 1)
    expect(fireBullet(engine.state, ship, rng)).not.toBeNull()
    expect(player.fireWait).toBe(FIRE_COOLDOWN)

    // 50-75%: 3-shot burst at 150ms, then 500ms pause
    player.burst = 0.75
    player.burstShots = 0
    player.fireWait = FIRE_COOLDOWN
    advanceGameTime(engine.state, FIRE_COOLDOWN)
    expect(fireBullet(engine.state, ship, rng)).not.toBeNull()
    expect(player.burstShots).toBe(1)
    expect(player.fireWait).toBe(FIRE_COOLDOWN)
    advanceGameTime(engine.state, FIRE_COOLDOWN)
    expect(fireBullet(engine.state, ship, rng)).not.toBeNull()
    expect(player.burstShots).toBe(2)
    expect(player.fireWait).toBe(FIRE_COOLDOWN)
    advanceGameTime(engine.state, FIRE_COOLDOWN)
    expect(fireBullet(engine.state, ship, rng)).not.toBeNull()
    expect(player.burstShots).toBe(0)
    expect(player.fireWait).toBe(BURST_PAUSE_Q3)
    advanceGameTime(engine.state, BURST_PAUSE_Q3 - 1)
    expect(fireBullet(engine.state, ship, rng)).toBeNull()
    advanceGameTime(engine.state, 1)

    // 25-50%: 2-shot burst at 150ms, then 550ms pause
    player.burst = 0.49
    player.burstShots = 0
    player.fireWait = FIRE_COOLDOWN
    expect(fireBullet(engine.state, ship, rng)).not.toBeNull()
    expect(player.burstShots).toBe(1)
    expect(player.fireWait).toBe(FIRE_COOLDOWN)
    advanceGameTime(engine.state, FIRE_COOLDOWN)
    expect(fireBullet(engine.state, ship, rng)).not.toBeNull()
    expect(player.burstShots).toBe(0)
    expect(player.fireWait).toBe(BURST_PAUSE_Q2)
    advanceGameTime(engine.state, BURST_PAUSE_Q2 - 1)
    expect(fireBullet(engine.state, ship, rng)).toBeNull()
    advanceGameTime(engine.state, 1)

    // 0-25%: 1-shot burst, then 650ms pause
    player.burst = 0.2
    player.burstShots = 0
    player.fireWait = FIRE_COOLDOWN
    expect(fireBullet(engine.state, ship, rng)).not.toBeNull()
    expect(player.burstShots).toBe(0)
    expect(player.fireWait).toBe(BURST_PAUSE_Q1)
    advanceGameTime(engine.state, BURST_PAUSE_Q1 - 1)
    expect(fireBullet(engine.state, ship, rng)).toBeNull()
    advanceGameTime(engine.state, 1)

    // 0%: single deliberate shot every 750ms
    player.burst = 0
    player.burstShots = 0
    player.fireWait = FIRE_COOLDOWN
    expect(fireBullet(engine.state, ship, rng)).not.toBeNull()
    expect(player.burst).toBe(0)
    expect(player.fireWait).toBe(BURST_PAUSE_EMPTY)
    advanceGameTime(engine.state, BURST_PAUSE_EMPTY - 1)
    expect(fireBullet(engine.state, ship, rng)).toBeNull()
    advanceGameTime(engine.state, 1)
    expect(fireBullet(engine.state, ship, rng)).not.toBeNull()
  })

  it('drains 1/18 per shot and hits zero cleanly on shot 18', () => {
    const engine = createGame({ seed: 'burst-drain' })
    const rng = createTestRng()
    startPlayer(engine.state, 'p1', rng)
    const player = engine.state.players.get('p1')
    const ship = player?.shipId
      ? engine.state.ships.get(player.shipId)
      : undefined
    if (!player || !ship) return

    for (let i = 1; i <= 18; i++) {
      expect(fireBullet(engine.state, ship, rng)).not.toBeNull()
      if (i < 18) {
        expect(player.burst).toBeCloseTo(1 - i * BURST_SHOT_COST, 6)
        advanceGameTime(engine.state, player.fireWait)
      }
    }
    expect(player.burst).toBe(0)
    expect(player.fireWait).toBe(BURST_PAUSE_EMPTY)
  })

  it('resets burstShots after a natural pause >= 500ms', () => {
    const engine = createGame({ seed: 'burst-natural-pause' })
    const rng = createTestRng()
    startPlayer(engine.state, 'p1', rng)
    const player = engine.state.players.get('p1')
    const ship = player?.shipId
      ? engine.state.ships.get(player.shipId)
      : undefined
    if (!player || !ship) return

    player.burst = 0.7
    player.burstShots = 2
    player.fireWait = FIRE_COOLDOWN
    ship.firedAt = engine.state.now
    advanceGameTime(engine.state, BURST_PAUSE_Q3)

    expect(fireBullet(engine.state, ship, rng)).not.toBeNull()
    // Reset to 0 before incrementing -> 1 (not 3 triggering pause)
    expect(player.burstShots).toBe(1)
    expect(player.fireWait).toBe(FIRE_COOLDOWN)
  })

  it('refills 0.25 on small rock kill (capped at 1) and ignores large/medium rocks', () => {
    const engine = createGame({ seed: 'burst-refill' })
    const rng = createTestRng()
    startPlayer(engine.state, 'p1', rng)
    const player = engine.state.players.get('p1')
    const ship = player?.shipId
      ? engine.state.ships.get(player.shipId)
      : undefined
    if (!player || !ship) return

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

  it('refills 0.4 on enemy ship kill (capped at 1)', () => {
    const engine = createGame({ seed: 'burst-ship-kill' })
    const rng = createTestRng()
    startArena(engine.state, 'p1', 1, rng, 0)
    step(engine.state, {}, ARENA_RETURN_PERIOD + 100, rng)

    const p1 = engine.state.players.get('p1')
    const opp = [...engine.state.players.values()].find((p) => p.opponent)
    const p1Ship = p1?.shipId ? engine.state.ships.get(p1.shipId) : undefined
    expect(p1 && opp && p1Ship).toBeTruthy()
    if (!p1 || !opp || !p1Ship) return

    const oppShip = spawnShip(engine.state, opp.id, pointFromLatLng(0, 0), rng)
    opp.shipId = oppShip.id
    opp.alive = true

    p1.burst = 0.2
    const b1 = spawnBullet(engine.state, p1Ship, rng)
    handleCollisions(
      engine.state,
      [
        {
          a: { id: b1.id, type: 'bullet' },
          b: { id: oppShip.id, type: 'ship' },
          type: 'bullet-ship',
        },
      ],
      rng
    )
    expect(p1.burst).toBeCloseTo(0.2 + BURST_SHIP_KILL_GAIN, 6)

    // Re-spawn opponent and verify cap at 1.0
    const oppShip2 = spawnShip(engine.state, opp.id, pointFromLatLng(0, 0), rng)
    opp.shipId = oppShip2.id
    opp.alive = true
    p1.burst = 0.85
    const b2 = spawnBullet(engine.state, p1Ship, rng)
    handleCollisions(
      engine.state,
      [
        {
          a: { id: b2.id, type: 'bullet' },
          b: { id: oppShip2.id, type: 'ship' },
          type: 'bullet-ship',
        },
      ],
      rng
    )
    expect(p1.burst).toBe(1)
  })

  it('resets burst reserve, burstShots, and fireWait on crash/respawn and next round', () => {
    const engine = createGame({ seed: 'burst-arena-respawn' })
    const rng = createTestRng()
    startArena(engine.state, 'p1', 1, rng, 0)

    step(engine.state, {}, ARENA_RETURN_PERIOD + 100, rng)

    const p1 = engine.state.players.get('p1')
    const opp = [...engine.state.players.values()].find((p) => p.opponent)
    expect(p1).toBeDefined()
    expect(opp).toBeDefined()
    if (!p1 || !opp) return

    p1.burst = 0.1
    p1.burstShots = 2
    p1.fireWait = BURST_PAUSE_Q1
    opp.burst = 0.15
    opp.burstShots = 1
    opp.fireWait = BURST_PAUSE_Q2
    killPlayer(engine.state, p1.id)
    killPlayer(engine.state, opp.id)

    step(
      engine.state,
      {},
      Math.max(SHIP_REGENERATION_WAIT_PERIOD, ARENA_RETURN_PERIOD) + 100,
      rng
    )
    expect(p1.alive).toBe(true)
    expect(p1.burst).toBe(1)
    expect(p1.burstShots).toBe(0)
    expect(p1.fireWait).toBe(FIRE_COOLDOWN)
    expect(opp.alive).toBe(true)
    expect(opp.burst).toBe(1)
    expect(opp.burstShots).toBe(0)
    expect(opp.fireWait).toBe(FIRE_COOLDOWN)

    p1.burst = 0
    p1.fireWait = BURST_PAUSE_EMPTY
    p1.lives = 0
    killPlayer(engine.state, p1.id)
    expect(engine.state.endedAt).not.toBeNull()
    startNextRound(engine.state, p1.id, pointFromLatLng(0, 0), rng)
    expect(p1.alive).toBe(true)
    expect(p1.burst).toBe(1)
    expect(p1.burstShots).toBe(0)
    expect(p1.fireWait).toBe(FIRE_COOLDOWN)
  })

  it('preserves burst state across copyGame / startFromCopy', () => {
    const engine = createGame({ seed: 'burst-copy' })
    const rng = createTestRng()
    startPlayer(engine.state, 'p1', rng)
    const player = engine.state.players.get('p1')
    if (!player) return
    player.burst = 0.42
    player.burstShots = 1
    player.fireWait = BURST_PAUSE_Q2

    const copy = copyGame(engine.state)
    player.burst = 0.99
    player.burstShots = 0
    player.fireWait = FIRE_COOLDOWN
    startFromCopy(engine.state, copy)
    const restored = engine.state.players.get('p1')
    expect(restored?.burst).toBeCloseTo(0.42, 6)
    expect(restored?.burstShots).toBe(1)
    expect(restored?.fireWait).toBe(BURST_PAUSE_Q2)
  })
})
