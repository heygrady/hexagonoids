import { beforeEach, describe, expect, it } from 'vite-plus/test'
import {
  createReactiveEngine,
  useGameOver,
  useGameTime,
  useWave,
} from '../../src/features/solid/index.js'
import { resetIdCounter, spawnWave, startPlayer } from '../../src/index.js'
import { inRoot } from '../helpers/inRoot.js'
import { pointFromLatLng } from '../helpers/points.js'

const IDLE_INPUT = (playerId: string) => ({
  [playerId]: { left: false, right: false, thrust: false, fire: false },
})

describe('createReactiveEngine', () => {
  beforeEach(() => {
    resetIdCounter()
  })

  it('returns valid state', () => {
    const engine = inRoot(() => createReactiveEngine({ seed: 'test' }))
    expect(engine.state).toBeDefined()
    expect(engine.state.now).toBe(0)
    expect(engine.state.wave).toBe(0)
    expect(engine.state.endedAt).toBeNull()
    expect(engine.tick).toBeInstanceOf(Function)
    expect(engine.getSpatialIndex).toBeInstanceOf(Function)
    expect(engine.rng).toBeDefined()
  })

  it('invalidates the cached spatial index after reactive mutations', () => {
    const engine = inRoot(() => createReactiveEngine({ seed: 'test' }))
    const before = engine.getSpatialIndex()

    engine.mutate((state) =>
      spawnWave(state, pointFromLatLng(0, 0), engine.rng)
    )

    const after = engine.getSpatialIndex()
    expect(after).not.toBe(before)
    expect(
      engine.queryRocksNear(pointFromLatLng(0, 0), Math.PI).length
    ).toBeGreaterThan(0)
  })

  it('tick advances game time', () => {
    const engine = inRoot(() => createReactiveEngine({ seed: 'test' }))
    expect(engine.state.now).toBe(0)

    engine.mutate((state) => startPlayer(state, 'p1', engine.rng))
    engine.tick(IDLE_INPUT('p1'), 16)

    expect(engine.state.now).toBeGreaterThan(0)
  })

  it('reactive memos track game time changes', () => {
    const engine = inRoot(() => createReactiveEngine({ seed: 'test' }))
    const gameTime = inRoot(() => useGameTime(engine))

    expect(gameTime()).toBe(0)

    engine.mutate((state) => startPlayer(state, 'p1', engine.rng))
    engine.tick(IDLE_INPUT('p1'), 16)

    expect(gameTime()).toBeGreaterThan(0)
  })

  it('pool signals update when entities are added', () => {
    const engine = inRoot(() => createReactiveEngine({ seed: 'test' }))

    expect(engine.shipIds()).toHaveLength(0)
    expect(engine.rockIds()).toHaveLength(0)

    // startPlayer spawns a ship; mutate wraps it in produce for reactivity
    engine.mutate((state) => startPlayer(state, 'p1', engine.rng))

    expect(engine.shipIds().length).toBeGreaterThan(0)
    expect(engine.playerIds().length).toBeGreaterThan(0)
  })

  it('entity state changes are tracked', () => {
    const engine = inRoot(() => createReactiveEngine({ seed: 'test' }))

    engine.mutate((state) => startPlayer(state, 'p1', engine.rng))
    engine.tick(IDLE_INPUT('p1'), 16)

    const ids = engine.shipIds()
    expect(ids.length).toBeGreaterThan(0)

    const shipId = ids[0]!
    const ship = engine.state.ships.get(shipId)
    expect(ship).toBeDefined()

    // Tick with thrust to change ship state
    engine.tick(
      { p1: { left: false, right: false, thrust: true, fire: false } },
      100
    )

    const updatedShip = engine.state.ships.get(shipId)
    expect(updatedShip).toBeDefined()
    // After thrust, angular velocity should be non-zero
    expect(updatedShip!.angularVelocity.length()).toBeGreaterThan(0)
  })

  it('useGameOver tracks end state', () => {
    const engine = inRoot(() => createReactiveEngine({ seed: 'test' }))
    const gameOver = inRoot(() => useGameOver(engine))

    expect(gameOver()).toBe(false)
  })

  it('useWave tracks wave number', () => {
    const engine = inRoot(() => createReactiveEngine({ seed: 'test' }))
    const wave = inRoot(() => useWave(engine))

    expect(wave()).toBe(0)
  })

  it('bullet pool updates when bullets spawn', () => {
    const engine = inRoot(() => createReactiveEngine({ seed: 'test' }))

    expect(engine.bulletIds()).toHaveLength(0)

    engine.mutate((state) => startPlayer(state, 'p1', engine.rng))
    engine.tick(IDLE_INPUT('p1'), 16)

    // Fire a bullet
    engine.tick(
      { p1: { left: false, right: false, thrust: false, fire: true } },
      16
    )

    expect(engine.bulletIds().length).toBeGreaterThan(0)
  })

  it('pool signals track entity removal', () => {
    const engine = inRoot(() => createReactiveEngine({ seed: 'test' }))

    engine.mutate((state) => startPlayer(state, 'p1', engine.rng))
    expect(engine.shipIds().length).toBe(1)

    // Remove the ship
    const shipId = engine.shipIds()[0]!
    engine.mutate((state) => {
      state.ships.delete(shipId)
    })

    expect(engine.shipIds().length).toBe(0)
  })

  it('rock pool signal updates when rocks are added via spawnWave', () => {
    const engine = inRoot(() => createReactiveEngine({ seed: 'test' }))

    expect(engine.rockIds()).toHaveLength(0)

    engine.mutate((state) =>
      spawnWave(state, pointFromLatLng(0, 0), engine.rng)
    )

    expect(engine.rockIds().length).toBeGreaterThan(0)
  })

  it('reseed clears entities and resets game time', () => {
    const engine = inRoot(() => createReactiveEngine({ seed: 'test' }))

    // Add entities and advance time
    engine.mutate((state) => startPlayer(state, 'p1', engine.rng))
    engine.tick(IDLE_INPUT('p1'), 16)
    engine.mutate((state) =>
      spawnWave(state, pointFromLatLng(0, 0), engine.rng)
    )

    expect(engine.state.now).toBeGreaterThan(0)
    expect(engine.rockIds().length).toBeGreaterThan(0)

    // Reseed should clear everything and start fresh
    engine.reseed('new-seed', 'p1')

    expect(engine.state.now).toBe(0)
    expect(engine.state.wave).toBe(0)
    expect(engine.rockIds()).toHaveLength(0)
    expect(engine.bulletIds()).toHaveLength(0)
    // startPlayer is called inside reseed, so ship/player exist
    expect(engine.shipIds().length).toBe(1)
    expect(engine.playerIds().length).toBe(1)
  })

  it('reseed with a different seed produces a different RNG', () => {
    const engine = inRoot(() => createReactiveEngine({ seed: 'seed-a' }))
    const rngBefore = engine.rng

    engine.reseed('seed-b', 'p1')

    // The rng getter should return a new RNG instance
    expect(engine.rng).not.toBe(rngBefore)
  })
})
