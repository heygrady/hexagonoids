import { describe, expect, it } from 'vite-plus/test'
import {
  defaultGameState,
  defaultShipState,
  elapsed,
  type GameState,
} from '../../src/index.js'

function makeState(now = 0): GameState {
  return {
    ...defaultGameState,
    ships: new Map(),
    rocks: new Map(),
    bullets: new Map(),
    players: new Map(),
    rounds: [],
    now,
  }
}

describe('defaults', () => {
  it('provides independent default ship state values', () => {
    const a = { ...defaultShipState, id: 's1', playerId: 'p1' }
    const b = { ...defaultShipState, id: 's2', playerId: 'p2' }
    expect(a.id).not.toBe(b.id)
    expect(a.alive).toBe(true)
  })
})

describe('gameTime', () => {
  it('elapsed returns Infinity for null timestamps', () => {
    const state = makeState()
    expect(elapsed(state, null)).toBe(Infinity)
  })

  it('elapsed returns correct ms since timestamp', () => {
    const state = makeState(5000)
    expect(elapsed(state, 3000)).toBe(2000)
  })
})
