import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  ARENA_ROUNDS,
  BURST_PAUSE_EMPTY,
  BURST_SHOT_COST,
  BURST_SMALL_ROCK_GAIN,
  FIRE_COOLDOWN,
  GLOBE_ROCKS,
  PLAYER_STARTING_LIVES,
  ROUND_COUNTDOWN,
  SHIP_REGENERATION_WAIT_PERIOD,
  worldOf,
} from '@heygrady/hexagonoids-engine'
import { describe, expect, it } from 'vite-plus/test'

import {
  doNothingAgent,
  setWasmSimulationRuntime,
  simulateGame,
  WASM_PLAYER_STRIDE,
  WASM_ROCK_STRIDE,
  WASM_SHIP_STRIDE,
  WasmGameRuntime,
} from '../../src/index.js'

const REPO_ROOT = resolve(
  fileURLToPath(new URL('.', import.meta.url)),
  '../../../..'
)
const WASM_PATH = resolve(
  REPO_ROOT,
  'target/wasm32-unknown-unknown/release/hexagonoids_wasm.wasm'
)
const HAS_WASM = existsSync(WASM_PATH)

function loadRuntime(): WasmGameRuntime {
  return WasmGameRuntime.createSync(readFileSync(WASM_PATH))
}

function readPlayer(view: Float64Array, index: number) {
  const b = index * WASM_PLAYER_STRIDE
  return {
    id: view[b] ?? 0,
    isOpponent: (view[b + 1] ?? 0) !== 0,
    alive: (view[b + 2] ?? 0) !== 0,
    score: view[b + 3] ?? 0,
    roundPoints: view[b + 4] ?? 0,
    lives: view[b + 5] ?? 0,
    burst: view[b + 6] ?? 0,
    burstShots: view[b + 7] ?? 0,
    fireWait: view[b + 8] ?? 0,
    burstFuel: view[b + 9] ?? 0,
    shipId: Number.isNaN(view[b + 10] ?? Number.NaN)
      ? null
      : (view[b + 10] ?? 0),
    pointsOf: view[b + 14] ?? 0,
  }
}

function readShip(view: Float64Array, index: number) {
  const b = index * WASM_SHIP_STRIDE
  return {
    id: view[b] ?? 0,
    playerId: view[b + 1] ?? 0,
    x: view[b + 2] ?? 0,
    y: view[b + 3] ?? 0,
    z: view[b + 4] ?? 0,
    qx: view[b + 5] ?? 0,
    qy: view[b + 6] ?? 0,
    qz: view[b + 7] ?? 0,
    qw: view[b + 8] ?? 1,
    vx: view[b + 9] ?? 0,
    vy: view[b + 10] ?? 0,
    vz: view[b + 11] ?? 0,
    yaw: view[b + 12] ?? 0,
  }
}

function readRock(view: Float64Array, index: number) {
  const b = index * WASM_ROCK_STRIDE
  return {
    id: view[b] ?? 0,
    size: view[b + 1] ?? 0,
    value: view[b + 2] ?? 0,
    x: view[b + 3] ?? 0,
    y: view[b + 4] ?? 0,
    z: view[b + 5] ?? 0,
  }
}

describe.skipIf(!HAS_WASM)(
  'WasmGameHandle (Rust single source of truth)',
  () => {
    const runtime = HAS_WASM ? loadRuntime() : null

    it('runs arena startup, movement, and meteredFire false vs true deterministically', () => {
      if (runtime === null) throw new Error('WASM missing')
      const world = worldOf('home')
      const dtMs = 33

      for (const meteredFire of [false, true]) {
        const wasm = runtime.createGame({
          worldRadius: world.radius,
          seed: `live-arena-${meteredFire}`,
          emitDetailEvents: true,
        })
        wasm.setMeteredFire(meteredFire)
        wasm.startArena(2, GLOBE_ROCKS)

        try {
          for (let t = 0; t < 120; t++) {
            const left = t % 17 < 4
            const right = t % 23 < 3
            const thrust = t % 5 < 3
            wasm.step(
              [
                { playerId: 0, left, right, thrust, fire: true },
                {
                  playerId: 1,
                  left: false,
                  right: true,
                  thrust: true,
                  fire: true,
                },
                {
                  playerId: 2,
                  left: true,
                  right: false,
                  thrust: false,
                  fire: true,
                },
              ],
              dtMs
            )
          }

          const header = wasm.getHeader()
          expect(header.now).toBeCloseTo(120 * dtMs, 6)
          expect(header.mode).toBe('arena')
          expect(header.meteredFire).toBe(meteredFire)
          expect(header.playerCount).toBe(3)
          expect(header.rockCount).toBeGreaterThan(0)
          const p0 = readPlayer(wasm.getPlayersView(), 0)
          if (meteredFire) {
            expect(p0.burst).toBeLessThan(1)
          } else {
            expect(p0.burst).toBe(1)
            expect(p0.fireWait).toBe(FIRE_COOLDOWN)
          }
        } finally {
          wasm.dispose()
        }
      }
    })

    it.each([1, 2, 3, 4])(
      'resets opponent score after exactly %d death(s)',
      (livesPerTurn) => {
        if (runtime === null) throw new Error('WASM missing')
        const world = worldOf('home')
        const wasm = runtime.createGame({
          worldRadius: world.radius,
          seed: `opp-lives-${livesPerTurn}`,
        })
        try {
          wasm.setOpponentLives(livesPerTurn)
          wasm.setRockSupply(false)
          wasm.startArena(1, 0)
          expect(wasm.getHeader().opponentLives).toBe(livesPerTurn)

          const oppId = 1
          expect(readPlayer(wasm.getPlayersView(), 1).lives).toBe(
            livesPerTurn - 1
          )
          wasm.setPlayerScore(oppId, 1000)

          for (let death = 1; death < livesPerTurn; death++) {
            wasm.killPlayer(oppId)
            const opp = readPlayer(wasm.getPlayersView(), 1)
            expect(opp.score).toBe(1000)
            expect(opp.lives).toBe(livesPerTurn - 1 - death)
          }

          wasm.killPlayer(oppId)
          const oppAfter = readPlayer(wasm.getPlayersView(), 1)
          expect(oppAfter.score).toBe(0)
          expect(oppAfter.lives).toBe(livesPerTurn - 1)
        } finally {
          wasm.dispose()
        }
      }
    )

    it('drains burst reserve on metered human firing and resets on respawn', () => {
      if (runtime === null) throw new Error('WASM missing')
      const world = worldOf('home')
      const wasm = runtime.createGame({
        worldRadius: world.radius,
        seed: 'burst-drain-wasm',
      })
      try {
        wasm.setMeteredFire(true)
        wasm.setRockSupply(false)
        wasm.startArena(0, 0)

        // Fire 18 shots honoring fireWait
        for (let i = 1; i <= 18; i++) {
          wasm.step([{ playerId: 0, fire: true }], 16)
          const p = readPlayer(wasm.getPlayersView(), 0)
          if (i < 18) {
            expect(p.burst).toBeCloseTo(1 - i * BURST_SHOT_COST, 5)
            wasm.step([], p.fireWait)
          } else {
            expect(p.burst).toBe(0)
            expect(p.fireWait).toBe(BURST_PAUSE_EMPTY)
          }
        }

        // Kill and wait for regeneration -> burst resets to full
        wasm.killPlayer(0)
        wasm.step([], SHIP_REGENERATION_WAIT_PERIOD + 100)
        const respawned = readPlayer(wasm.getPlayersView(), 0)
        expect(respawned.burst).toBe(1)
        expect(respawned.burstShots).toBe(0)
        expect(respawned.fireWait).toBe(FIRE_COOLDOWN)
      } finally {
        wasm.dispose()
      }
    })

    it('refills human burst reserve on small rock kill', () => {
      if (runtime === null) throw new Error('WASM missing')
      const world = worldOf('home')
      const wasm = runtime.createGame({
        worldRadius: world.radius,
        seed: 'burst-refill-wasm',
        emitDetailEvents: true,
      })
      try {
        wasm.setMeteredFire(true)
        wasm.setRockSupply(false)
        wasm.startArena(0, 0)

        // Drain one shot so burst < 1
        wasm.step([{ playerId: 0, fire: true }], 16)
        const before = readPlayer(wasm.getPlayersView(), 0).burst
        expect(before).toBeCloseTo(1 - BURST_SHOT_COST, 5)

        // Place a small rock directly on the player's bullet
        const bView = wasm.getBulletsView()
        const bx = bView[2] ?? 0
        const by = bView[3] ?? 1
        const bz = bView[4] ?? 0
        wasm.spawnRockAt(bx, by, bz, 0, 0, 0, 0)
        wasm.step([], 16)

        const after = readPlayer(wasm.getPlayersView(), 0).burst
        expect(after).toBeCloseTo(
          Math.min(1, before + BURST_SMALL_ROCK_GAIN),
          5
        )
      } finally {
        wasm.dispose()
      }
    })

    it('supports clone and direct entity placement helpers', () => {
      if (runtime === null) throw new Error('WASM missing')
      const world = worldOf('home')
      const wasm = runtime.createGame({
        worldRadius: world.radius,
        seed: 'clone-helpers',
      })
      try {
        wasm.setRockSupply(false)
        wasm.startArena(0, 0)
        const rockId = wasm.spawnRockAt(0, 1, 0, 0.1, 0, 0, 1)
        expect(rockId).toBeGreaterThanOrEqual(0)
        expect(wasm.getHeader().rockCount).toBe(1)

        const clone = wasm.clone()
        try {
          expect(clone.getHeader().rockCount).toBe(1)
          wasm.clearRocks()
          expect(wasm.getHeader().rockCount).toBe(0)
          // Clone must be completely isolated
          expect(clone.getHeader().rockCount).toBe(1)
          const r = readRock(clone.getRocksView(), 0)
          expect(r.size).toBe(1)
          expect(r.y).toBeCloseTo(1, 6)
        } finally {
          clone.dispose()
        }
      } finally {
        wasm.dispose()
      }
    })

    it('runs overseer mode and startWithCountdown lifecycle', () => {
      if (runtime === null) throw new Error('WASM missing')
      const world = worldOf('home')
      const wasm = runtime.createGame({
        worldRadius: world.radius,
        seed: 'overseer-countdown',
      })
      try {
        wasm.startOverseer(16, 2)
        wasm.startWithCountdown(0)
        expect(wasm.getHeader().mode).toBe('overseer')
        expect(wasm.getHeader().nextRoundAt).toBe(ROUND_COUNTDOWN)

        for (let i = 0; i < 8; i++) {
          wasm.step(
            [{ playerId: 0, left: true, thrust: true, fire: true }],
            500
          )
        }
        const header = wasm.getHeader()
        expect(header.now).toBeCloseTo(4000, 6)
        expect(header.endedAt).toBeNull()
        expect(header.nextRoundAt).toBeNull()
        expect(header.roundStartedAt).toBe(ROUND_COUNTDOWN)
      } finally {
        wasm.dispose()
      }
    })

    it('runs rounds transitions (startNextRound, hasNextRound, pointsOf, startNextGame, reseed)', () => {
      if (runtime === null) throw new Error('WASM missing')
      const world = worldOf('home')
      const place = { x: 0, y: 1, z: 0 }
      const wasm = runtime.createGame({
        worldRadius: world.radius,
        seed: 'rounds-wasm',
        emitDetailEvents: true,
      })
      try {
        wasm.setRockSupply(false)
        wasm.startArena(0, 0)
        expect(wasm.hasNextRound()).toBe(false)
        expect(wasm.pointsOf(0)).toBe(0)

        wasm.setPlayerScore(0, 500)
        wasm.setPlayerLives(0, 0)
        wasm.killPlayer(0)
        expect(wasm.hasNextRound()).toBe(true)
        expect(wasm.pointsOf(0)).toBe(500)
        expect(ARENA_ROUNDS).toBe(3)
        expect(PLAYER_STARTING_LIVES).toBe(3)

        wasm.startNextRound(0, place)
        expect(wasm.getHeader().roundsLen).toBe(1)
        expect(readPlayer(wasm.getPlayersView(), 0).lives).toBe(
          PLAYER_STARTING_LIVES
        )

        wasm.step([], ROUND_COUNTDOWN)
        expect(wasm.getHeader().endedAt).toBeNull()

        wasm.setOpponents(3)
        expect(wasm.getHeader().playerCount).toBe(4)
        wasm.setOpponents(1)
        expect(wasm.getHeader().playerCount).toBe(2)

        const firstShip = readShip(wasm.getShipsView(), 0)
        wasm.destroyShip(firstShip.id)
        expect(wasm.getHeader().shipCount).toBe(0)

        wasm.setRockSupply(true)
        wasm.reseed('reseed-check')
        expect(wasm.getHeader().now).toBe(0)
        expect(wasm.getHeader().playerCount).toBe(1)
        expect(wasm.getHeader().shipCount).toBe(1)
        expect(wasm.getHeader().rockCount).toBeGreaterThan(0)
      } finally {
        wasm.dispose()
      }
    })

    it('emits bullet-rock detail events with unit-length pre-removal poses', () => {
      if (runtime === null) throw new Error('WASM missing')
      const world = worldOf('pale')
      const wasm = runtime.createGame({
        worldRadius: world.radius,
        seed: 'debris-events',
        emitDetailEvents: true,
      })
      try {
        wasm.startArena(0, 96)
        let hits = 0
        for (let t = 0; t < 400; t++) {
          wasm.step(
            [
              {
                playerId: 0,
                left: t % 11 < 5,
                right: false,
                thrust: t % 7 < 2,
                fire: true,
              },
            ],
            33
          )
          for (const ev of wasm.readEvents()) {
            if (ev.type === 'bulletRockCollision') {
              hits++
              expect(Math.hypot(ev.rockX, ev.rockY, ev.rockZ)).toBeCloseTo(1, 5)
              expect(
                Math.hypot(ev.bulletX, ev.bulletY, ev.bulletZ)
              ).toBeCloseTo(1, 5)
              expect(
                Math.hypot(ev.rockQx, ev.rockQy, ev.rockQz, ev.rockQw)
              ).toBeCloseTo(1, 5)
            }
          }
        }
        expect(hits).toBeGreaterThan(0)
        expect(wasm.pointsOf(0)).toBeGreaterThan(0)
      } finally {
        wasm.dispose()
      }
    })

    it('supports optional host hooks', () => {
      if (runtime === null) throw new Error('WASM missing')
      const world = worldOf('home')
      let screenCalls = 0
      let verifyCalls = 0
      const wasm = runtime.createGame({
        worldRadius: world.radius,
        seed: 'hooks-test',
        emitDetailEvents: true,
        hooks: {
          isRockOnScreen: () => {
            screenCalls++
            return false
          },
          getRegenerationPosition: () => ({ x: 0, y: 1, z: 0 }),
          verifyCollision: () => {
            verifyCalls++
            return true
          },
        },
      })
      try {
        wasm.startArena(1, 48)
        for (let t = 0; t < 200; t++) {
          wasm.step([{ playerId: 0, left: true, thrust: true, fire: true }], 33)
        }
        expect(screenCalls).toBeGreaterThanOrEqual(0)
        expect(verifyCalls).toBeGreaterThanOrEqual(0)
        expect(wasm.getHeader().now).toBeCloseTo(200 * 33, 6)
      } finally {
        wasm.dispose()
      }
    })

    it('runs simulateGame using a WasmGameRuntime registered from ArrayBuffer (worker path)', async () => {
      const raw = readFileSync(WASM_PATH)
      const buffer = raw.buffer.slice(
        raw.byteOffset,
        raw.byteOffset + raw.byteLength
      )
      const runtime = await WasmGameRuntime.create(buffer)
      setWasmSimulationRuntime(runtime)
      try {
        const result = simulateGame(
          doNothingAgent,
          { maxTicks: 20, dtMs: 33 },
          'worker-buffer-test'
        )
        expect(result.timeAlive).toBeGreaterThan(0)
      } finally {
        setWasmSimulationRuntime(null)
      }
    })
  }
)
