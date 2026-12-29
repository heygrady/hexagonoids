import { beforeEach, describe, expect, it } from 'vite-plus/test'
import {
  advanceGameTime,
  ARENA_RETURN_PERIOD,
  BOT_BURST_PAUSE_EMPTY,
  BOT_BURST_PAUSE_Q1,
  BOT_BURST_PAUSE_Q2,
  BOT_BURST_PAUSE_Q3,
  BOT_BURST_PAUSE_Q4,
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

  it('returns the expected human (60/40/20%) and bot (70/45/20%, max 5-shot) shot limits and pauses', () => {
    // Human profile
    expect(burstShotLimit(1, false)).toBe(0)
    expect(burstShotLimit(0.61, false)).toBe(0)
    expect(burstShotLimit(0.6, false)).toBe(3)
    expect(burstShotLimit(0.41, false)).toBe(3)
    expect(burstShotLimit(0.4, false)).toBe(2)
    expect(burstShotLimit(0.21, false)).toBe(2)
    expect(burstShotLimit(0.2, false)).toBe(1)
    expect(burstShotLimit(0, false)).toBe(1)

    expect(burstPauseMs(1, false)).toBe(FIRE_COOLDOWN)
    expect(burstPauseMs(0.61, false)).toBe(FIRE_COOLDOWN)
    expect(burstPauseMs(0.6, false)).toBe(BURST_PAUSE_Q3)
    expect(burstPauseMs(0.41, false)).toBe(BURST_PAUSE_Q3)
    expect(burstPauseMs(0.4, false)).toBe(BURST_PAUSE_Q2)
    expect(burstPauseMs(0.21, false)).toBe(BURST_PAUSE_Q2)
    expect(burstPauseMs(0.2, false)).toBe(BURST_PAUSE_Q1)
    expect(burstPauseMs(0.01, false)).toBe(BURST_PAUSE_Q1)
    expect(burstPauseMs(0, false)).toBe(BURST_PAUSE_EMPTY)

    // Bot profile (capped at 5-shot burst, never unlimited spray)
    expect(burstShotLimit(1, true)).toBe(5)
    expect(burstShotLimit(0.71, true)).toBe(5)
    expect(burstShotLimit(0.7, true)).toBe(3)
    expect(burstShotLimit(0.46, true)).toBe(3)
    expect(burstShotLimit(0.45, true)).toBe(2)
    expect(burstShotLimit(0.21, true)).toBe(2)
    expect(burstShotLimit(0.2, true)).toBe(1)
    expect(burstShotLimit(0, true)).toBe(1)

    expect(burstPauseMs(1, true)).toBe(BOT_BURST_PAUSE_Q4)
    expect(burstPauseMs(0.71, true)).toBe(BOT_BURST_PAUSE_Q4)
    expect(burstPauseMs(0.7, true)).toBe(BOT_BURST_PAUSE_Q3)
    expect(burstPauseMs(0.46, true)).toBe(BOT_BURST_PAUSE_Q3)
    expect(burstPauseMs(0.45, true)).toBe(BOT_BURST_PAUSE_Q2)
    expect(burstPauseMs(0.21, true)).toBe(BOT_BURST_PAUSE_Q2)
    expect(burstPauseMs(0.2, true)).toBe(BOT_BURST_PAUSE_Q1)
    expect(burstPauseMs(0.01, true)).toBe(BOT_BURST_PAUSE_Q1)
    expect(burstPauseMs(0, true)).toBe(BOT_BURST_PAUSE_EMPTY)
  })

  it('applies the human burst profile (40% spray, 3/2/1 bursts with 260/320/420/550ms pauses)', () => {
    const engine = createGame({ seed: 'burst-human' })
    engine.state.meteredFire = true
    const rng = createTestRng()
    startPlayer(engine.state, 'p1', rng)
    const player = engine.state.players.get('p1')
    const ship = player?.shipId
      ? engine.state.ships.get(player.shipId)
      : undefined
    if (!player || !ship) return

    // >60%: spray at 150ms
    player.burst = 0.7
    expect(fireBullet(engine.state, ship, rng)).not.toBeNull()
    expect(player.fireWait).toBe(FIRE_COOLDOWN)
    advanceGameTime(engine.state, FIRE_COOLDOWN)

    // 40-60%: 3-shot burst then 260ms pause
    player.burst = 0.6
    player.burstShots = 0
    player.fireWait = FIRE_COOLDOWN
    expect(fireBullet(engine.state, ship, rng)).not.toBeNull()
    expect(player.burstShots).toBe(1)
    advanceGameTime(engine.state, FIRE_COOLDOWN)
    expect(fireBullet(engine.state, ship, rng)).not.toBeNull()
    expect(player.burstShots).toBe(2)
    advanceGameTime(engine.state, FIRE_COOLDOWN)
    expect(fireBullet(engine.state, ship, rng)).not.toBeNull()
    expect(player.burstShots).toBe(0)
    expect(player.fireWait).toBe(BURST_PAUSE_Q3)
    advanceGameTime(engine.state, BURST_PAUSE_Q3 - 1)
    expect(fireBullet(engine.state, ship, rng)).toBeNull()
    advanceGameTime(engine.state, 1)

    // 20-40%: 2-shot burst then 320ms pause
    player.burst = 0.39
    player.burstShots = 0
    player.fireWait = FIRE_COOLDOWN
    expect(fireBullet(engine.state, ship, rng)).not.toBeNull()
    expect(player.burstShots).toBe(1)
    advanceGameTime(engine.state, FIRE_COOLDOWN)
    expect(fireBullet(engine.state, ship, rng)).not.toBeNull()
    expect(player.burstShots).toBe(0)
    expect(player.fireWait).toBe(BURST_PAUSE_Q2)
    advanceGameTime(engine.state, BURST_PAUSE_Q2 - 1)
    expect(fireBullet(engine.state, ship, rng)).toBeNull()
    advanceGameTime(engine.state, 1)

    // 0-20%: 1-shot then 420ms pause
    player.burst = 0.15
    player.burstShots = 0
    player.fireWait = FIRE_COOLDOWN
    expect(fireBullet(engine.state, ship, rng)).not.toBeNull()
    expect(player.fireWait).toBe(BURST_PAUSE_Q1)
    advanceGameTime(engine.state, BURST_PAUSE_Q1 - 1)
    expect(fireBullet(engine.state, ship, rng)).toBeNull()
    advanceGameTime(engine.state, 1)

    // 0%: 550ms empty cooldown
    player.burst = 0
    player.fireWait = FIRE_COOLDOWN
    expect(fireBullet(engine.state, ship, rng)).not.toBeNull()
    expect(player.fireWait).toBe(BURST_PAUSE_EMPTY)
  })

  it('applies the capped bot burst profile (5/3/2/1 bursts with 450/500/550/650/750ms pauses)', () => {
    const engine = createGame({ seed: 'burst-bot' })
    const rng = createTestRng()
    startPlayer(engine.state, 'opp-1', rng)
    const bot = engine.state.players.get('opp-1')
    const ship = bot?.shipId ? engine.state.ships.get(bot.shipId) : undefined
    if (!bot || !ship) return
    bot.opponent = true

    // At 100%, bot is capped to 5-shot burst then 450ms pause (never unlimited spray)
    bot.burst = 1
    for (let i = 0; i < 4; i++) {
      expect(fireBullet(engine.state, ship, rng)).not.toBeNull()
      expect(bot.fireWait).toBe(FIRE_COOLDOWN)
      advanceGameTime(engine.state, FIRE_COOLDOWN)
    }
    expect(fireBullet(engine.state, ship, rng)).not.toBeNull()
    expect(bot.fireWait).toBe(BOT_BURST_PAUSE_Q4)
    advanceGameTime(engine.state, BOT_BURST_PAUSE_Q4 - 1)
    expect(fireBullet(engine.state, ship, rng)).toBeNull()
    advanceGameTime(engine.state, 1)

    // After 450ms pause completes, burst > 0.45..0.70 allows 3-shot burst then 500ms pause
    bot.burst = 0.7
    for (let i = 0; i < 2; i++) {
      expect(fireBullet(engine.state, ship, rng)).not.toBeNull()
      expect(bot.fireWait).toBe(FIRE_COOLDOWN)
      advanceGameTime(engine.state, FIRE_COOLDOWN)
    }
    expect(fireBullet(engine.state, ship, rng)).not.toBeNull()
    expect(bot.fireWait).toBe(BOT_BURST_PAUSE_Q3)
    advanceGameTime(engine.state, BOT_BURST_PAUSE_Q3)

    // Empty bot waits 750ms
    bot.burst = 0
    bot.fireWait = FIRE_COOLDOWN
    expect(fireBullet(engine.state, ship, rng)).not.toBeNull()
    expect(bot.fireWait).toBe(BOT_BURST_PAUSE_EMPTY)
  })

  it('keeps refill unlocking fireWait for humans while bots keep their active burst pause', () => {
    const engine = createGame({ seed: 'burst-bot-no-unlock' })
    const rng = createTestRng()
    startArena(engine.state, 'p1', 1, rng, 0)
    const opp = [...engine.state.players.values()].find((p) => p.opponent)
    if (!opp) return
    const oppShip = spawnShip(engine.state, opp.id, pointFromLatLng(0, 0), rng)
    opp.shipId = oppShip.id
    opp.alive = true
    opp.burst = 0.5
    opp.burstShots = 1
    opp.fireWait = BOT_BURST_PAUSE_Q2

    const small = spawnRock(
      engine.state,
      pointFromLatLng(0, 0),
      ROCK_SMALL_SIZE,
      rng
    )
    const b = spawnBullet(engine.state, oppShip, rng)
    handleCollisions(
      engine.state,
      [
        {
          a: { id: b.id, type: 'bullet' },
          b: { id: small.id, type: 'rock' },
          type: 'bullet-rock',
        },
      ],
      rng
    )
    expect(opp.burst).toBeCloseTo(0.5 + BURST_SMALL_ROCK_GAIN, 6)
    expect(opp.burstShots).toBe(1)
    expect(opp.fireWait).toBe(BOT_BURST_PAUSE_Q2)
  })

  it('immediately unlocks fireWait and resets burstShots when a small rock or ship kill refills burst', () => {
    const engine = createGame({ seed: 'burst-unlock' })
    const rng = createTestRng()
    startArena(engine.state, 'p1', 1, rng, 0)
    const p1 = engine.state.players.get('p1')
    const opp = [...engine.state.players.values()].find((p) => p.opponent)
    const p1Ship = p1?.shipId ? engine.state.ships.get(p1.shipId) : undefined
    if (!p1 || !opp || !p1Ship) return

    // Simulate jammed-at-90% scenario on small rock kill
    p1.burst = 0.15
    p1.burstShots = 1
    p1.fireWait = BURST_PAUSE_EMPTY
    const small = spawnRock(
      engine.state,
      pointFromLatLng(0, 0),
      ROCK_SMALL_SIZE,
      rng
    )
    const b1 = spawnBullet(engine.state, p1Ship, rng)
    handleCollisions(
      engine.state,
      [
        {
          a: { id: b1.id, type: 'bullet' },
          b: { id: small.id, type: 'rock' },
          type: 'bullet-rock',
        },
      ],
      rng
    )
    expect(p1.burst).toBeCloseTo(0.15 + BURST_SMALL_ROCK_GAIN, 6)
    expect(p1.burstShots).toBe(0)
    expect(p1.fireWait).toBe(FIRE_COOLDOWN)

    // Simulate jammed-at-90% scenario on enemy ship kill
    p1.burst = 0.55
    p1.burstShots = 2
    p1.fireWait = BURST_PAUSE_Q1
    const oppShip = spawnShip(engine.state, opp.id, pointFromLatLng(0, 0), rng)
    opp.shipId = oppShip.id
    opp.alive = true
    const b2 = spawnBullet(engine.state, p1Ship, rng)
    handleCollisions(
      engine.state,
      [
        {
          a: { id: b2.id, type: 'bullet' },
          b: { id: oppShip.id, type: 'ship' },
          type: 'bullet-ship',
        },
      ],
      rng
    )
    expect(p1.burst).toBeCloseTo(0.55 + BURST_SHIP_KILL_GAIN, 6)
    expect(p1.burstShots).toBe(0)
    expect(p1.fireWait).toBe(FIRE_COOLDOWN)
  })

  it('keeps human firing unrestricted at 150ms when meteredFire is false while bots stay metered', () => {
    const engine = createGame({ seed: 'burst-unmetered-human' })
    expect(engine.state.meteredFire).toBe(false)
    const rng = createTestRng()
    startArena(engine.state, 'p1', 1, rng, 0)
    const p1 = engine.state.players.get('p1')
    const opp = [...engine.state.players.values()].find((p) => p.opponent)
    const p1Ship = p1?.shipId ? engine.state.ships.get(p1.shipId) : undefined
    if (!p1 || !opp || !p1Ship) return

    p1.burst = 0
    p1.fireWait = BURST_PAUSE_EMPTY
    for (let i = 0; i < 4; i++) {
      expect(fireBullet(engine.state, p1Ship, rng)).not.toBeNull()
      expect(p1.burst).toBe(0)
      advanceGameTime(engine.state, FIRE_COOLDOWN)
    }

    // Bot remains metered even when meteredFire is false
    const oppShip = spawnShip(engine.state, opp.id, pointFromLatLng(0, 0), rng)
    opp.shipId = oppShip.id
    opp.alive = true
    opp.burst = 0
    opp.fireWait = FIRE_COOLDOWN
    expect(fireBullet(engine.state, oppShip, rng)).not.toBeNull()
    expect(opp.fireWait).toBe(BOT_BURST_PAUSE_EMPTY)
  })

  it('drains 1/18 per shot and hits zero cleanly on shot 18', () => {
    const engine = createGame({ seed: 'burst-drain' })
    engine.state.meteredFire = true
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

  it('ignores large and medium rocks for burst refill and caps small rock refill at 1', () => {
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

    player.burst = 0.9
    const small = spawnRock(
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
          b: { id: small.id, type: 'rock' },
          type: 'bullet-rock',
        },
      ],
      rng
    )
    expect(player.burst).toBe(1)
  })

  it('enforces ecological burstFuel rules (both, rocks, ships)', () => {
    const engine = createGame({ seed: 'burst-food-chain' })
    const rng = createTestRng()
    startArena(engine.state, 'p1', 1, rng, 0)
    const p1 = engine.state.players.get('p1')
    const opp = [...engine.state.players.values()].find((p) => p.opponent)
    const p1Ship = p1?.shipId ? engine.state.ships.get(p1.shipId) : undefined
    if (!p1 || !opp || !p1Ship) return

    const hitSmallRock = () => {
      const small = spawnRock(
        engine.state,
        pointFromLatLng(0, 0),
        ROCK_SMALL_SIZE,
        rng
      )
      const b = spawnBullet(engine.state, p1Ship, rng)
      handleCollisions(
        engine.state,
        [
          {
            a: { id: b.id, type: 'bullet' },
            b: { id: small.id, type: 'rock' },
            type: 'bullet-rock',
          },
        ],
        rng
      )
    }

    const hitEnemyShip = () => {
      const oppShip = spawnShip(
        engine.state,
        opp.id,
        pointFromLatLng(0, 0),
        rng
      )
      opp.shipId = oppShip.id
      opp.alive = true
      const b = spawnBullet(engine.state, p1Ship, rng)
      handleCollisions(
        engine.state,
        [
          {
            a: { id: b.id, type: 'bullet' },
            b: { id: oppShip.id, type: 'ship' },
            type: 'bullet-ship',
          },
        ],
        rng
      )
    }

    // Hunter ('ships'): ignores small rocks, refills & unlocks on ships
    p1.burstFuel = 'ships'
    p1.burst = 0.2
    p1.fireWait = BURST_PAUSE_EMPTY
    hitSmallRock()
    expect(p1.burst).toBeCloseTo(0.2, 6)
    expect(p1.fireWait).toBe(BURST_PAUSE_EMPTY)
    hitEnemyShip()
    expect(p1.burst).toBeCloseTo(0.2 + BURST_SHIP_KILL_GAIN, 6)
    expect(p1.fireWait).toBe(FIRE_COOLDOWN)

    // Miner ('rocks'): ignores ships, refills & unlocks on small rocks
    p1.burstFuel = 'rocks'
    p1.burst = 0.2
    p1.fireWait = BURST_PAUSE_EMPTY
    hitEnemyShip()
    expect(p1.burst).toBeCloseTo(0.2, 6)
    expect(p1.fireWait).toBe(BURST_PAUSE_EMPTY)
    hitSmallRock()
    expect(p1.burst).toBeCloseTo(0.2 + BURST_SMALL_ROCK_GAIN, 6)
    expect(p1.fireWait).toBe(FIRE_COOLDOWN)

    // Generalist / Human ('both'): refills on either
    p1.burstFuel = 'both'
    p1.burst = 0.1
    hitSmallRock()
    expect(p1.burst).toBeCloseTo(0.1 + BURST_SMALL_ROCK_GAIN, 6)
    hitEnemyShip()
    expect(p1.burst).toBeCloseTo(
      0.1 + BURST_SMALL_ROCK_GAIN + BURST_SHIP_KILL_GAIN,
      6
    )
  })

  it('resets burst state on crash/respawn, next round, and preserves across copyGame', () => {
    const engine = createGame({ seed: 'burst-arena-respawn' })
    const rng = createTestRng()
    startArena(engine.state, 'p1', 1, rng, 0)
    step(engine.state, {}, ARENA_RETURN_PERIOD + 100, rng)

    const p1 = engine.state.players.get('p1')
    const opp = [...engine.state.players.values()].find((p) => p.opponent)
    if (!p1 || !opp) return

    p1.burst = 0.42
    p1.burstShots = 1
    p1.fireWait = BURST_PAUSE_Q2
    const copy = copyGame(engine.state)
    p1.burst = 0.99
    startFromCopy(engine.state, copy)
    expect(engine.state.players.get('p1')?.burst).toBeCloseTo(0.42, 6)

    const p1After = engine.state.players.get('p1')
    if (!p1After) return
    killPlayer(engine.state, p1After.id)
    killPlayer(engine.state, opp.id)
    step(
      engine.state,
      {},
      Math.max(SHIP_REGENERATION_WAIT_PERIOD, ARENA_RETURN_PERIOD) + 100,
      rng
    )
    expect(p1After.burst).toBe(1)
    expect(p1After.burstShots).toBe(0)
    expect(p1After.fireWait).toBe(FIRE_COOLDOWN)
    expect(opp.burst).toBe(1)

    p1After.burst = 0
    p1After.fireWait = BURST_PAUSE_EMPTY
    p1After.lives = 0
    killPlayer(engine.state, p1After.id)
    startNextRound(engine.state, p1After.id, pointFromLatLng(0, 0), rng)
    expect(p1After.burst).toBe(1)
    expect(p1After.fireWait).toBe(FIRE_COOLDOWN)
  })
})
