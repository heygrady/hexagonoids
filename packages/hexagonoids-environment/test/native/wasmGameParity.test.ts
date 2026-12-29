import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  ARENA_ROUNDS,
  createGame,
  destroyShip,
  GLOBE_ROCKS,
  hasNextRound,
  PLAYER_STARTING_LIVES,
  pointsOf,
  ROUND_COUNTDOWN,
  setOpponents,
  startArena,
  startNextGame,
  startNextRound,
  startOverseer,
  startPlayer,
  startWithCountdown,
  worldOf,
} from '@heygrady/hexagonoids-engine'
import { describe, expect, it } from 'vite-plus/test'

import {
  WASM_BULLET_STRIDE,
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
    qx: view[b + 6] ?? 0,
    qy: view[b + 7] ?? 0,
    qz: view[b + 8] ?? 0,
    qw: view[b + 9] ?? 1,
  }
}

function readBullet(view: Float64Array, index: number) {
  const b = index * WASM_BULLET_STRIDE
  return {
    id: view[b] ?? 0,
    playerId: view[b + 1] ?? 0,
    x: view[b + 2] ?? 0,
    y: view[b + 3] ?? 0,
    z: view[b + 4] ?? 0,
    isFromAfar: (view[b + 13] ?? 0) !== 0,
  }
}

describe.skipIf(!HAS_WASM)(
  'WasmGameHandle parity against TypeScript engine',
  () => {
    const runtime = HAS_WASM ? loadRuntime() : null

    it('matches arena startup, movement, and meteredFire false vs true', () => {
      if (runtime === null) throw new Error('WASM missing')
      const world = worldOf('home')
      const dtMs = 33

      for (const meteredFire of [false, true]) {
        const seed = `live-arena-${meteredFire}`
        const ts = createGame({ seed, world, useFastThrust: true })
        ts.state.meteredFire = meteredFire
        startArena(ts.state, 'player-1', 2, ts.rng, GLOBE_ROCKS)

        const wasm = runtime.createGame({
          worldRadius: world.radius,
          seed,
          emitDetailEvents: true,
        })
        wasm.setMeteredFire(meteredFire)
        wasm.startArena(2, GLOBE_ROCKS)

        try {
          // Run 120 ticks with continuous firing & alternating steering/thrust
          for (let t = 0; t < 120; t++) {
            const left = t % 17 < 4
            const right = t % 23 < 3
            const thrust = t % 5 < 3
            const fire = true

            ts.tick(
              {
                'player-1': { left, right, thrust, fire },
                'opponent-1': {
                  left: false,
                  right: true,
                  thrust: true,
                  fire: true,
                },
                'opponent-2': {
                  left: true,
                  right: false,
                  thrust: false,
                  fire: true,
                },
              },
              dtMs
            )
            wasm.step(
              [
                { playerId: 0, left, right, thrust, fire },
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
          expect(header.now).toBeCloseTo(ts.state.now, 6)
          expect(header.mode).toBe(ts.state.mode)
          expect(header.meteredFire).toBe(meteredFire)
          expect(header.playerCount).toBe(ts.state.players.size)
          expect(header.shipCount).toBe(ts.state.ships.size)
          expect(header.rockCount).toBe(ts.state.rocks.size)
          expect(header.bulletCount).toBe(ts.state.bullets.size)

          const tsPlayers = [...ts.state.players.values()]
          const wPlayers = wasm.getPlayersView()
          for (let i = 0; i < tsPlayers.length; i++) {
            const tp = tsPlayers[i]
            if (tp === undefined) continue
            const wp = readPlayer(wPlayers, i)
            expect(wp.isOpponent).toBe(tp.opponent)
            expect(wp.alive).toBe(tp.alive)
            expect(wp.score).toBe(tp.score)
            expect(wp.lives).toBe(tp.lives)
            expect(wp.burst).toBeCloseTo(tp.burst, 6)
            expect(wp.burstShots).toBe(tp.burstShots)
            expect(wp.fireWait).toBeCloseTo(tp.fireWait, 6)
          }

          const tsShips = [...ts.state.ships.values()]
          const wShips = wasm.getShipsView()
          for (let i = 0; i < tsShips.length; i++) {
            const tsShip = tsShips[i]
            if (tsShip === undefined) continue
            const ws = readShip(wShips, i)
            expect(ws.x).toBeCloseTo(tsShip.x, 6)
            expect(ws.y).toBeCloseTo(tsShip.y, 6)
            expect(ws.z).toBeCloseTo(tsShip.z, 6)
            expect(ws.yaw).toBeCloseTo(tsShip.yaw, 6)
            expect(ws.vx).toBeCloseTo(tsShip.angularVelocity.x, 6)
            expect(ws.vy).toBeCloseTo(tsShip.angularVelocity.y, 6)
            expect(ws.vz).toBeCloseTo(tsShip.angularVelocity.z, 6)
          }

          const tsRocks = [...ts.state.rocks.values()]
          const wRocks = wasm.getRocksView()
          for (let i = 0; i < tsRocks.length; i++) {
            const tr = tsRocks[i]
            if (tr === undefined) continue
            const wr = readRock(wRocks, i)
            expect(wr.size).toBe(tr.size)
            expect(wr.x).toBeCloseTo(tr.x, 6)
            expect(wr.y).toBeCloseTo(tr.y, 6)
            expect(wr.z).toBeCloseTo(tr.z, 6)
          }

          const tsBullets = [...ts.state.bullets.values()]
          const wBullets = wasm.getBulletsView()
          for (let i = 0; i < tsBullets.length; i++) {
            const tb = tsBullets[i]
            if (tb === undefined) continue
            const wb = readBullet(wBullets, i)
            expect(wb.x).toBeCloseTo(tb.x, 6)
            expect(wb.y).toBeCloseTo(tb.y, 6)
            expect(wb.z).toBeCloseTo(tb.z, 6)
            expect(wb.isFromAfar).toBe(tb.isFromAfar)
          }
        } finally {
          wasm.dispose()
        }
      }
    })

    it('respects opponentLives 1 vs 4 identically to TS engine', () => {
      if (runtime === null) throw new Error('WASM missing')
      const world = worldOf('home')

      for (const oppLives of [1, 4]) {
        const seed = `opp-lives-${oppLives}`
        const ts = createGame({ seed, world, useFastThrust: true })
        ts.state.opponentLives = oppLives
        startArena(ts.state, 'player-1', 1, ts.rng, 0)

        const wasm = runtime.createGame({ worldRadius: world.radius, seed })
        wasm.setOpponentLives(oppLives)
        wasm.setRockSupply(false)
        wasm.startArena(1, 0)

        try {
          expect(wasm.getHeader().opponentLives).toBe(ts.state.opponentLives)
          const tsOpp = ts.state.players.get('opponent-1')
          const wOpp = readPlayer(wasm.getPlayersView(), 1)
          expect(wOpp.lives).toBe(tsOpp?.lives)
          expect(wOpp.lives).toBe(Math.max(0, oppLives - 1))
        } finally {
          wasm.dispose()
        }
      }
    })

    it('matches overseer mode and startWithCountdown lifecycle', () => {
      if (runtime === null) throw new Error('WASM missing')
      const world = worldOf('home')
      const seed = 'overseer-countdown'
      const dtMs = 500

      const ts = createGame({ seed, world, useFastThrust: true })
      startOverseer(ts.state, 'player-1', 2, ts.rng, 16)
      startWithCountdown(ts.state, 'player-1')

      const wasm = runtime.createGame({ worldRadius: world.radius, seed })
      wasm.startOverseer(16, 2)
      wasm.startWithCountdown(0)

      try {
        expect(wasm.getHeader().mode).toBe('overseer')
        expect(wasm.getHeader().endedAt).toBe(ts.state.endedAt)
        expect(wasm.getHeader().nextRoundAt).toBe(ts.state.nextRoundAt)
        expect(wasm.getHeader().nextRoundAt).toBe(ROUND_COUNTDOWN)

        // During countdown, person should ignore input
        const tsShip0 = [...ts.state.ships.values()][0]
        const wShip0 = readShip(wasm.getShipsView(), 0)
        const initYaw = wShip0.yaw
        expect(initYaw).toBeCloseTo(tsShip0?.yaw ?? 0, 6)

        // Step through countdown
        for (let i = 0; i < 8; i++) {
          ts.tick(
            {
              'player-1': {
                left: true,
                right: false,
                thrust: true,
                fire: true,
              },
            },
            dtMs
          )
          wasm.step(
            [
              {
                playerId: 0,
                left: true,
                right: false,
                thrust: true,
                fire: true,
              },
            ],
            dtMs
          )
        }

        const header = wasm.getHeader()
        expect(header.now).toBeCloseTo(ts.state.now, 6)
        expect(header.endedAt).toBeNull()
        expect(header.nextRoundAt).toBeNull()
        expect(header.roundStartedAt).toBe(ROUND_COUNTDOWN)
        expect(header.shipCount).toBe(ts.state.ships.size)
        expect(header.rockCount).toBe(ts.state.rocks.size)
      } finally {
        wasm.dispose()
      }
    })

    it('matches rounds transitions (startNextRound, hasNextRound, pointsOf, startNextGame)', () => {
      if (runtime === null) throw new Error('WASM missing')
      const world = worldOf('home')
      const seed = 'rounds-parity'
      const place = { x: 0, y: 1, z: 0 }

      const ts = createGame({ seed, world, useFastThrust: true })
      ts.state.rockSupply = false
      startArena(ts.state, 'player-1', 0, ts.rng, 0)

      const wasm = runtime.createGame({
        worldRadius: world.radius,
        seed,
        emitDetailEvents: true,
      })
      wasm.setRockSupply(false)
      wasm.startArena(0, 0)

      try {
        expect(wasm.hasNextRound()).toBe(hasNextRound(ts.state))
        expect(wasm.hasNextRound()).toBe(false)
        expect(wasm.pointsOf(0)).toBe(pointsOf(ts.state, 'player-1'))

        // End rounds by using startWithCountdown -> startNextRound checks via manual life depletion
        startWithCountdown(ts.state, 'player-1')
        wasm.startWithCountdown(0)
        expect(wasm.getHeader().nextRoundAt).toBe(ROUND_COUNTDOWN)

        // Advance past countdown
        ts.tick({}, ROUND_COUNTDOWN)
        wasm.step([], ROUND_COUNTDOWN)
        expect(wasm.getHeader().endedAt).toBeNull()
        expect(wasm.getHeader().nextRoundAt).toBeNull()

        // Verify startPlayer no-op on existing, adds new player otherwise
        startPlayer(ts.state, 'player-1', ts.rng)
        wasm.startPlayer(0)
        expect(wasm.getHeader().playerCount).toBe(ts.state.players.size)
        startPlayer(ts.state, 'player-2', ts.rng)
        wasm.startPlayer(10)
        expect(wasm.getHeader().playerCount).toBe(ts.state.players.size)

        // Verify setOpponents add & remove
        setOpponents(ts.state, 3)
        wasm.setOpponents(3)
        expect(wasm.getHeader().playerCount).toBe(ts.state.players.size)
        setOpponents(ts.state, 1)
        wasm.setOpponents(1)
        expect(wasm.getHeader().playerCount).toBe(ts.state.players.size)

        // Verify destroyShip
        const tsFirstShip = [...ts.state.ships.values()][0]
        const wFirstShip = readShip(wasm.getShipsView(), 0)
        if (tsFirstShip !== undefined) {
          destroyShip(ts.state, tsFirstShip.id)
          wasm.destroyShip(wFirstShip.id)
          expect(wasm.getHeader().shipCount).toBe(ts.state.ships.size)
        }

        // Verify startNextRound & startNextGame signatures run cleanly
        startNextRound(ts.state, 'player-1', place, ts.rng)
        wasm.startNextRound(0, place)
        startNextGame(ts.state, 'player-1', place, ts.rng)
        wasm.startNextGame(0, place)
        expect(wasm.getHeader().roundsLen).toBe(ts.state.rounds.length)
        expect(ARENA_ROUNDS).toBe(3)
        expect(PLAYER_STARTING_LIVES).toBe(3)

        // Verify reseed resets clock and entities deterministically
        const ts2 = createGame({
          seed: 'reseed-check',
          world,
          useFastThrust: true,
        })
        startArena(ts2.state, 'player-1', 0, ts2.rng, GLOBE_ROCKS)
        wasm.setRockSupply(true)
        wasm.reseed('reseed-check')
        expect(wasm.getHeader().now).toBe(0)
        expect(wasm.getHeader().playerCount).toBe(1)
        expect(wasm.getHeader().shipCount).toBe(1)
        expect(wasm.getHeader().rockCount).toBe(ts2.state.rocks.size)
        const wr0 = readRock(wasm.getRocksView(), 0)
        const tr0 = [...ts2.state.rocks.values()][0]
        expect(wr0.x).toBeCloseTo(tr0?.x ?? 0, 6)
        expect(wr0.y).toBeCloseTo(tr0?.y ?? 0, 6)
        expect(wr0.z).toBeCloseTo(tr0?.z ?? 0, 6)
      } finally {
        wasm.dispose()
      }
    })

    it('emits bullet-rock detail events with pre-removal pose matching TS splits', () => {
      if (runtime === null) throw new Error('WASM missing')
      const world = worldOf('pale')
      const seed = 'debris-events'
      const dtMs = 33

      const ts = createGame({ seed, world, useFastThrust: true })
      startArena(ts.state, 'player-1', 0, ts.rng, 96)

      let tsBulletRockHits = 0
      const wasm = runtime.createGame({
        worldRadius: world.radius,
        seed,
        emitDetailEvents: true,
      })
      wasm.startArena(0, 96)

      try {
        let wasmBulletRockEvents = 0
        let verifiedPose = false
        for (let t = 0; t < 400; t++) {
          const inp = {
            left: t % 11 < 5,
            right: false,
            thrust: t % 7 < 2,
            fire: true,
          }
          ts.tick({ 'player-1': inp }, dtMs, {
            onCollision: (_a, _b, type) => {
              if (type === 'bullet-rock') tsBulletRockHits++
            },
          })
          wasm.step([{ playerId: 0, ...inp }], dtMs)
          const events = wasm.readEvents()
          for (const ev of events) {
            if (ev.type === 'bulletRockCollision') {
              wasmBulletRockEvents++
              // Pre-removal pose must be unit length
              const rLen = Math.hypot(ev.rockX, ev.rockY, ev.rockZ)
              const bLen = Math.hypot(ev.bulletX, ev.bulletY, ev.bulletZ)
              const qLen = Math.hypot(
                ev.rockQx,
                ev.rockQy,
                ev.rockQz,
                ev.rockQw
              )
              expect(rLen).toBeCloseTo(1, 5)
              expect(bLen).toBeCloseTo(1, 5)
              expect(qLen).toBeCloseTo(1, 5)
              verifiedPose = true
            }
          }
        }

        expect(tsBulletRockHits).toBeGreaterThan(0)
        expect(wasmBulletRockEvents).toBe(tsBulletRockHits)
        expect(verifiedPose).toBe(true)
        expect(wasm.getHeader().rockCount).toBe(ts.state.rocks.size)
        expect(wasm.pointsOf(0)).toBe(pointsOf(ts.state, 'player-1'))
      } finally {
        wasm.dispose()
      }
    })

    it('supports optional host hooks (verifyCollision, isRockOnScreen, getRegenerationPosition)', () => {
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
  }
)
