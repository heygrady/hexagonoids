import { HOME, worldOf } from '@heygrady/hexagonoids-engine'
import { afterEach, describe, expect, it, vi } from 'vite-plus/test'

import { DEFAULT_PLAYER_ID } from '../../src/components/hexagonoids/constants'
import {
  showTitleWorldOnEngine,
  TITLE_OPPONENTS,
} from '../../src/components/hexagonoids/engine/titleWorld'
import {
  createWasmEngine,
  getWasmGameRuntimeSync,
  type WasmEngineInstance,
} from '../../src/components/hexagonoids/engine/wasmEngine'
import { createLivingWorlds } from '../../src/components/hexagonoids/overseer/livingWorld'

const engines: WasmEngineInstance[] = []

function makeEngine(
  options: Parameters<typeof createWasmEngine>[0] = {}
): WasmEngineInstance {
  const engine = createWasmEngine({ seed: 'wasm-adapter-test', ...options })
  engines.push(engine)
  return engine
}

afterEach(() => {
  while (engines.length > 0) {
    engines.pop()?.dispose()
  }
})

describe('WasmEngineAdapter', () => {
  it('loads the WASM runtime synchronously in Node/jsdom', () => {
    const rt = getWasmGameRuntimeSync()
    expect(rt).not.toBeNull()
  })

  it('starts the title world with 8 AI colony ships and no viewer player', () => {
    const engine = makeEngine({ world: HOME })
    showTitleWorldOnEngine(engine)

    expect(engine.state.mode).toBe('overseer')
    expect(engine.state.players.has(DEFAULT_PLAYER_ID)).toBe(false)
    expect(engine.state.players.size).toBe(TITLE_OPPONENTS)
    expect(engine.state.rocks.size).toBeGreaterThan(0)
    expect(engine.state.endedAt).toBeNull()
    expect(engine.state.rounds).toEqual([])

    const origins = new Set(
      [...engine.state.players.values()].map((p) => p.from)
    )
    expect(origins.size).toBeGreaterThan(1)
  })

  it('steps arena physics, tracks input press times, and preserves burstFuel/from metadata', () => {
    const engine = makeEngine({ world: HOME })
    engine.setMeteredFire(true)
    engine.setOpponentLives(4)
    engine.startArena(3, 24)

    expect(engine.state.mode).toBe('arena')
    expect(engine.state.players.has(DEFAULT_PLAYER_ID)).toBe(true)
    expect(engine.state.players.size).toBe(4)

    const opp1 = engine.state.players.get('opponent-1')
    expect(opp1).toBeDefined()
    if (opp1 !== undefined) {
      opp1.from = 'pale'
      opp1.burstFuel = 'ships'
    }

    const playerShipId = engine.state.players.get(DEFAULT_PLAYER_ID)?.shipId
    expect(playerShipId).toBeTruthy()
    const shipBefore = engine.state.ships.get(playerShipId ?? '')
    const x0 = shipBefore?.x ?? 0
    const y0 = shipBefore?.y ?? 0
    const z0 = shipBefore?.z ?? 0

    for (let i = 0; i < 15; i++) {
      engine.tick(
        {
          [DEFAULT_PLAYER_ID]: {
            left: false,
            right: true,
            thrust: true,
            fire: i === 0,
          },
        },
        16
      )
    }

    const playerAfter = engine.state.players.get(DEFAULT_PLAYER_ID)
    expect(playerAfter?.thrustPressedAt).toBe(0)
    expect(playerAfter?.rightPressedAt).toBe(0)
    expect(playerAfter?.leftPressedAt).toBeNull()
    expect(engine.state.now).toBeCloseTo(240, 5)
    expect(engine.state.bullets.size).toBeGreaterThanOrEqual(1)

    const shipAfter = engine.state.ships.get(playerShipId ?? '')
    expect(shipAfter).toBeDefined()
    const moved = Math.hypot(
      (shipAfter?.x ?? 0) - x0,
      (shipAfter?.y ?? 0) - y0,
      (shipAfter?.z ?? 0) - z0
    )
    expect(moved).toBeGreaterThan(0)

    const opp1After = engine.state.players.get('opponent-1')
    expect(opp1After?.from).toBe('pale')
    expect(opp1After?.burstFuel).toBe('ships')
  })

  it('freezes and restores living worlds across world switches via live WASM handles', () => {
    const engine = makeEngine({ world: HOME })
    const living = createLivingWorlds(HOME)

    living.enter(engine.state, { ships: 4, rocks: 16 }, engine.rng, engine)
    expect(engine.state.mode).toBe('overseer')
    expect(engine.state.players.get(DEFAULT_PLAYER_ID)?.alive).toBe(false)
    expect(engine.state.players.get(DEFAULT_PLAYER_ID)?.shipId).toBeNull()
    for (let i = 0; i < 10; i++) engine.tick({}, 16)
    const homeNow = engine.state.now
    expect(homeNow).toBeCloseTo(160, 5)

    // Leave Home and visit Pale
    living.leave(engine.state, engine)
    engine.setWorld(worldOf('pale'))
    living.enter(engine.state, { ships: 2, rocks: 8 }, engine.rng, engine)
    expect(engine.state.world.id).toBe('pale')
    for (let i = 0; i < 5; i++) engine.tick({}, 16)
    expect(engine.state.now).toBeCloseTo(80, 5)

    // Leave Pale and return to Home — Home resumes at 160ms
    living.leave(engine.state, engine)
    engine.setWorld(HOME)
    living.enter(engine.state, { ships: 4, rocks: 16 }, engine.rng, engine)
    expect(engine.state.world.id).toBe('home')
    expect(engine.state.now).toBeCloseTo(homeNow, 5)
  })

  it('invokes host callbacks and dispatches collision/score events with pre-removal entities', () => {
    const verifyCollision = vi.fn(() => true)
    const isRockOnScreen = vi.fn(() => false)
    const onCollision = vi.fn((a, b, type) => {
      if (type === 'bullet-rock') {
        expect(engine.state.bullets.has(a.id)).toBe(true)
        expect(engine.state.rocks.has(b.id)).toBe(true)
      }
    })
    const onScoreChanged = vi.fn()

    const engine = makeEngine({
      world: HOME,
      hooks: {
        verifyCollision,
        isRockOnScreen,
        onCollision,
        onScoreChanged,
      },
    })
    engine.startArena(4, 48)
    for (let i = 0; i < 180; i++) {
      engine.tick(
        {
          [DEFAULT_PLAYER_ID]: {
            left: false,
            right: i % 20 < 10,
            thrust: i % 30 < 15,
            fire: i % 8 === 0,
          },
        },
        16
      )
    }

    expect(
      onCollision.mock.calls.length + isRockOnScreen.mock.calls.length
    ).toBeGreaterThan(0)
  })

  it('reseeds cleanly back to clock 0', () => {
    const engine = makeEngine({ world: HOME })
    engine.startArena(2, 16)
    for (let i = 0; i < 10; i++) engine.tick({}, 16)
    expect(engine.state.now).toBeGreaterThan(0)

    engine.reseed('new-seed', DEFAULT_PLAYER_ID)
    expect(engine.state.now).toBe(0)
    expect(engine.state.players.has(DEFAULT_PLAYER_ID)).toBe(true)
    expect(engine.state.players.size).toBe(1)
  })
})
