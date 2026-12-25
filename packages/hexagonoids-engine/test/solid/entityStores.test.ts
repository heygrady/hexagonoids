import { beforeEach, describe, expect, it } from 'vite-plus/test'
import {
  createReactiveEngine,
  useBullet,
  useRock,
  useShip,
} from '../../src/features/solid/index.js'
import { resetIdCounter, spawnWave, startPlayer } from '../../src/index.js'
import { inRoot } from '../helpers/inRoot.js'
import { pointFromLatLng } from '../helpers/points.js'

const IDLE_INPUT = (playerId: string) => ({
  [playerId]: { left: false, right: false, thrust: false, fire: false },
})

describe('useShip', () => {
  beforeEach(() => {
    resetIdCounter()
  })

  it('returns state for a known ship id', () => {
    const engine = inRoot(() => createReactiveEngine({ seed: 'test' }))
    engine.mutate((state) => startPlayer(state, 'p1', engine.rng))

    const shipId = engine.shipIds()[0]!
    const ship = inRoot(() => useShip(engine, shipId))

    expect(ship()).toBeDefined()
    expect(ship()!.playerId).toBe('p1')
  })

  it('returns undefined for an unknown ship id', () => {
    const engine = inRoot(() => createReactiveEngine({ seed: 'test' }))
    const ship = inRoot(() => useShip(engine, 'nonexistent'))

    expect(ship()).toBeUndefined()
  })
})

describe('useRock', () => {
  beforeEach(() => {
    resetIdCounter()
  })

  it('returns state for a known rock id', () => {
    const engine = inRoot(() => createReactiveEngine({ seed: 'test' }))
    engine.mutate((state) =>
      spawnWave(state, pointFromLatLng(0, 0), engine.rng)
    )

    const rockId = engine.rockIds()[0]!
    const rock = inRoot(() => useRock(engine, rockId))

    expect(rock()).toBeDefined()
  })

  it('returns undefined for an unknown rock id', () => {
    const engine = inRoot(() => createReactiveEngine({ seed: 'test' }))
    const rock = inRoot(() => useRock(engine, 'nonexistent'))

    expect(rock()).toBeUndefined()
  })
})

describe('useBullet', () => {
  beforeEach(() => {
    resetIdCounter()
  })

  it('returns state for a known bullet id', () => {
    const engine = inRoot(() => createReactiveEngine({ seed: 'test' }))

    engine.mutate((state) => startPlayer(state, 'p1', engine.rng))
    engine.tick(IDLE_INPUT('p1'), 16)

    // Fire a bullet
    engine.tick(
      { p1: { left: false, right: false, thrust: false, fire: true } },
      16
    )

    const bulletId = engine.bulletIds()[0]!
    const bullet = inRoot(() => useBullet(engine, bulletId))

    expect(bullet()).toBeDefined()
  })

  it('returns undefined for an unknown bullet id', () => {
    const engine = inRoot(() => createReactiveEngine({ seed: 'test' }))
    const bullet = inRoot(() => useBullet(engine, 'nonexistent'))

    expect(bullet()).toBeUndefined()
  })
})
