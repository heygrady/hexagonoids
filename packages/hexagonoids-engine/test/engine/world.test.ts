import { describe, expect, it } from 'vite-plus/test'

import {
  ALONE_MOST_ROCKS,
  ALONE_ROCK_GROWTH,
  angleOn,
  closenessOn,
  createWorld,
  defaultGameState,
  type GameState,
  GLOBE_ROCKS,
  HOME,
  RADIUS,
  rockAmount,
  rockSurface,
  WORLDS,
  worldOf,
} from '../../src/index.js'

function makeState(overrides: Partial<GameState>): GameState {
  return {
    ...defaultGameState,
    ships: new Map(),
    rocks: new Map(),
    bullets: new Map(),
    players: new Map(),
    rounds: [],
    nextRoundAt: null,
    endedAt: null,
    ...overrides,
  }
}

describe('worlds catalogue', () => {
  it('defines HOME at RADIUS with stretch 1 and surface 1', () => {
    expect(HOME).toEqual({
      id: 'home',
      radius: RADIUS,
      stretch: 1,
      surface: 1,
    })
    expect(worldOf('home')).toEqual(HOME)
  })

  it('orders worlds from smallest (2.2) to largest (9.1) with unique names', () => {
    const keys = Object.keys(WORLDS)
    const list = Object.values(WORLDS)
    expect(list.length).toBeGreaterThanOrEqual(4)
    expect(Math.min(...list.map((w) => w.radius))).toBe(2.2)
    expect(Math.max(...list.map((w) => w.radius))).toBe(9.1)
    expect(new Set(keys).size).toBe(list.length)
  })

  it('scales angleOn and closenessOn consistently with stretch', () => {
    const small = worldOf('ultima')
    expect(angleOn(HOME, 0.5)).toBeCloseTo(0.5, 6)
    expect(angleOn(small, 0.5)).toBeCloseTo(0.5 * small.stretch, 6)
    expect(closenessOn(HOME, 0.5)).toBeCloseTo(Math.cos(0.5), 6)
    expect(closenessOn(small, 0.5)).toBeCloseTo(
      Math.cos(Math.min(Math.PI, 0.5 * small.stretch)),
      6
    )
  })

  it('uses a sub-linear surface curve on small worlds and exact surface on large worlds', () => {
    expect(rockSurface(1)).toBe(1)
    expect(rockSurface(2.5)).toBe(2.5)
    expect(rockSurface(0.25)).toBeCloseTo(0.25 ** 0.72, 6)
    expect(rockSurface(0.25)).toBeGreaterThan(0.25)
  })

  it('grows rockAmount linearly with elapsed minutes up to ALONE_MOST_ROCKS', () => {
    const start = makeState({
      world: HOME,
      globeRocks: GLOBE_ROCKS,
      rockGrowth: 10,
      roundStartedAt: 0,
      now: 0,
    })
    expect(rockAmount(start)).toBeCloseTo(GLOBE_ROCKS, 6)

    const later = makeState({
      world: HOME,
      globeRocks: GLOBE_ROCKS,
      rockGrowth: 10,
      roundStartedAt: 0,
      now: 60_000,
    })
    expect(rockAmount(later)).toBeCloseTo(GLOBE_ROCKS + 10, 6)

    const capped = makeState({
      world: HOME,
      globeRocks: GLOBE_ROCKS,
      rockGrowth: 10,
      roundStartedAt: 0,
      now: 60_000 * 1000,
    })
    expect(rockAmount(capped)).toBeCloseTo(ALONE_MOST_ROCKS, 6)
  })

  it('creates custom worlds with createWorld', () => {
    const custom = createWorld('custom' as typeof HOME.id, RADIUS * 2)
    expect(custom.stretch).toBeCloseTo(0.5, 6)
    expect(custom.surface).toBeCloseTo(4, 6)
  })
})
