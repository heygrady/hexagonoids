import { beforeEach, describe, expect, it } from 'vite-plus/test'
import {
  createReactiveEngine,
  usePlayer,
  usePlayerLives,
  usePlayerScore,
} from '../../src/features/solid/index.js'
import { resetIdCounter, startPlayer } from '../../src/index.js'
import { inRoot } from '../helpers/inRoot.js'

describe('playerStore', () => {
  beforeEach(() => {
    resetIdCounter()
  })

  it('usePlayer returns state for a known player', () => {
    const engine = inRoot(() => createReactiveEngine({ seed: 'test' }))
    engine.mutate((state) => startPlayer(state, 'p1', engine.rng))

    const player = inRoot(() => usePlayer(engine, 'p1'))

    expect(player()).toBeDefined()
    expect(player()!.score).toBe(0)
  })

  it('usePlayerScore returns 0 for an unknown player', () => {
    const engine = inRoot(() => createReactiveEngine({ seed: 'test' }))
    const score = inRoot(() => usePlayerScore(engine, 'nonexistent'))

    expect(score()).toBe(0)
  })

  it('usePlayerLives returns 0 for an unknown player', () => {
    const engine = inRoot(() => createReactiveEngine({ seed: 'test' }))
    const lives = inRoot(() => usePlayerLives(engine, 'nonexistent'))

    expect(lives()).toBe(0)
  })

  it('usePlayerLives returns lives for a known player', () => {
    const engine = inRoot(() => createReactiveEngine({ seed: 'test' }))
    engine.mutate((state) => startPlayer(state, 'p1', engine.rng))

    const lives = inRoot(() => usePlayerLives(engine, 'p1'))

    expect(lives()).toBeGreaterThan(0)
  })
})
