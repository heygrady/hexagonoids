import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { createGame, startArena, worldOf } from '@heygrady/hexagonoids-engine'
import { createExecutor } from '@neat-evolution/executor'
import { describe, expect, it } from 'vite-plus/test'

import { encodeGameState } from '../../src/encoding/encodeGameState.js'
import { INPUT_COUNT } from '../../src/encoding/layout.js'
import { scoreTogether } from '../../src/evaluation/flyTogether.js'
import { GOALS } from '../../src/evaluation/goals.js'
import {
  createWasmRunnerSync,
  setAcceleratedRunner,
  tryAutoLoadNodeRunner,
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

function makeTestExecutor(seedIndex: number) {
  // Valid 31 -> 4 phenotype compiled through real @neat-evolution/executor@0.6.0
  // so `executor.packedPhenotype` comes straight from neat-js!
  const inputs = Array.from({ length: INPUT_COUNT }, (_, i) => i)
  const outputs = [
    INPUT_COUNT,
    INPUT_COUNT + 1,
    INPUT_COUNT + 2,
    INPUT_COUNT + 3,
  ]
  const actions: Array<
    ['Link', number, number, number] | ['Activation', number, number, string]
  > = []
  for (let o = 0; o < 4; o++) {
    for (let i = 0; i < INPUT_COUNT; i++) {
      if ((i + o + seedIndex) % 3 !== 0) continue
      const w = (((i * 19 + o * 7 + seedIndex * 11) % 200) - 100) / 100
      actions.push(['Link', i, INPUT_COUNT + o, w])
    }
    actions.push(['Activation', INPUT_COUNT + o, 0, 'Sigmoid'])
  }
  return createExecutor({
    length: INPUT_COUNT + 4,
    inputs,
    outputs,
    actions: actions as never,
  })
}

describe.skipIf(!HAS_WASM)('Rust/WASM parity against TypeScript engine', () => {
  const wasmRunner = HAS_WASM
    ? createWasmRunnerSync(readFileSync(WASM_PATH))
    : null

  for (const worldId of ['home', 'pale', 'magnus'] as const) {
    it(`matches step-by-step state and 31-input vision on ${worldId}`, () => {
      const world = worldOf(worldId)
      const seed = `parity-${worldId}`
      const steps = 60
      const dtMs = 33
      const keys = new Uint8Array(steps)
      for (let t = 0; t < steps; t++) {
        keys[t] =
          (t % 5 === 0 ? 1 : 0) |
          (t % 7 === 0 ? 2 : 0) |
          (t % 2 === 0 ? 4 : 0) |
          (t % 6 === 0 ? 8 : 0)
      }

      // Run TS
      const game = createGame({ seed, world, useFastThrust: true })
      game.state.meteredFire = true
      startArena(game.state, 'player-1', 0, game.rng)
      for (let t = 0; t < steps; t++) {
        const mask = keys[t] ?? 0
        game.tick(
          {
            'player-1': {
              left: (mask & 1) !== 0,
              right: (mask & 2) !== 0,
              thrust: (mask & 4) !== 0,
              fire: (mask & 8) !== 0,
            },
          },
          dtMs
        )
      }
      const tsEnc = encodeGameState(game.state, 'player-1')

      // Run WASM probe
      const probe = wasmRunner?.parityProbe
      if (probe === undefined) throw new Error('WASM parityProbe missing')
      const buf = probe(seed, world.radius, keys, dtMs)
      let off = 0
      expect(buf[off++]).toBeCloseTo(game.state.now, 6)
      expect(buf[off++]).toBe(game.state.players.get('player-1')?.score ?? 0)
      expect(buf[off++]).toBe(game.state.players.get('player-1')?.lives ?? 0)

      const shipCount = buf[off++] ?? -1
      const tsShips = [...game.state.ships.values()]
      expect(shipCount).toBe(tsShips.length)
      for (const s of tsShips) {
        expect(buf[off++]).toBeCloseTo(s.x, 6)
        expect(buf[off++]).toBeCloseTo(s.y, 6)
        expect(buf[off++]).toBeCloseTo(s.z, 6)
        expect(buf[off++]).toBeCloseTo(s.yaw, 6)
        expect(buf[off++]).toBeCloseTo(s.angularVelocity.x, 6)
        expect(buf[off++]).toBeCloseTo(s.angularVelocity.y, 6)
        expect(buf[off++]).toBeCloseTo(s.angularVelocity.z, 6)
      }

      const rockCount = buf[off++] ?? -1
      const tsRocks = [...game.state.rocks.values()]
      expect(rockCount).toBe(tsRocks.length)
      for (const r of tsRocks) {
        expect(buf[off++]).toBeCloseTo(r.x, 6)
        expect(buf[off++]).toBeCloseTo(r.y, 6)
        expect(buf[off++]).toBeCloseTo(r.z, 6)
        expect(buf[off++]).toBe(r.size)
      }

      const bulletCount = buf[off++] ?? -1
      const tsBullets = [...game.state.bullets.values()]
      expect(bulletCount).toBe(tsBullets.length)
      for (const b of tsBullets) {
        expect(buf[off++]).toBeCloseTo(b.x, 6)
        expect(buf[off++]).toBeCloseTo(b.y, 6)
        expect(buf[off++]).toBeCloseTo(b.z, 6)
      }

      // Compare all 31 vision inputs number by number
      for (let i = 0; i < INPUT_COUNT; i++) {
        expect(buf[off++]).toBeCloseTo(tsEnc[i] ?? 0, 6)
      }
    })
  }

  it('matches scoreTogether (10 pilots, hunter with closeCalls) on Home', () => {
    const networks = Array.from({ length: 10 }, (_, i) => makeTestExecutor(i))
    expect(networks[0]?.packedPhenotype?.version).toBe(1)

    setAcceleratedRunner(null)
    const jsScores = scoreTogether(networks, GOALS.hunter, 2, 'group-parity', {
      maxTicks: 400,
    })

    setAcceleratedRunner(wasmRunner)
    const wasmScores = scoreTogether(
      networks,
      GOALS.hunter,
      2,
      'group-parity',
      { maxTicks: 400 }
    )

    // Restore auto runner
    tryAutoLoadNodeRunner('auto')

    expect(wasmScores.length).toBe(jsScores.length)
    for (let i = 0; i < jsScores.length; i++) {
      expect(wasmScores[i]).toBeCloseTo(jsScores[i] ?? 0, 5)
    }
  })

  it('matches scoreTogether (10 pilots, aimMoments enabled) on Home', () => {
    const networks = Array.from({ length: 10 }, (_, i) => makeTestExecutor(i))
    const aimGoal = {
      ...GOALS.miner,
      closeCalls: false,
      aimMoments: true,
    }

    setAcceleratedRunner(null)
    const jsScores = scoreTogether(networks, aimGoal, 2, 'aim-parity', {
      maxTicks: 400,
    })

    setAcceleratedRunner(wasmRunner)
    const wasmScores = scoreTogether(networks, aimGoal, 2, 'aim-parity', {
      maxTicks: 400,
    })

    tryAutoLoadNodeRunner('auto')

    expect(wasmScores.length).toBe(jsScores.length)
    for (let i = 0; i < jsScores.length; i++) {
      expect(wasmScores[i]).toBeCloseTo(jsScores[i] ?? 0, 5)
    }
  })
})
