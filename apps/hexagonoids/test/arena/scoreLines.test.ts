import { WORLDS } from '@heygrady/hexagonoids-engine'
import { WasmSimulation } from '@heygrady/hexagonoids-environment'
import { describe, expect, it } from 'vite-plus/test'

import {
  MAX_WATCH_BOARD,
  scoreLines,
} from '../../src/components/hexagonoids/arena/scoreLines'
import {
  clearLeague,
  sendEnvoys,
} from '../../src/components/hexagonoids/league/league'
import { stubStorage } from '../helpers/storage'

describe('scoreLines in Watch mode', () => {
  it('ranks opponents by score descending, caps at 10, highlights #1, and excludes the viewer', () => {
    const sim = WasmSimulation.create({
      seed: 'watch-board',
      personId: 'player-1',
    })
    sim.handle.startOverseer(16, 24)
    sim.syncState()
    const { state } = sim
    for (let i = 1; i <= 24; i++) {
      const player = state.players.get(`opponent-${i}`)
      if (player !== undefined) player.score = i * 100
    }
    const lines = scoreLines(state, true)
    expect(lines).toHaveLength(MAX_WATCH_BOARD)
    expect(lines.map((line) => line.id)).toEqual(
      Array.from({ length: 10 }, (_, i) => `opponent-${24 - i}`)
    )
    expect(lines.map((line) => line.place)).toEqual([
      0, 1, 2, 3, 4, 5, 6, 7, 8, 9,
    ])
    expect(lines[0]?.isMain).toBe(true)
    expect(lines.slice(1).every((line) => !line.isMain)).toBe(true)
    expect(lines.every((line) => line.id !== 'player-1')).toBe(true)
    sim.dispose()
  })

  it('includes colony names when envoys are present on Home', () => {
    stubStorage(new Map())
    clearLeague()
    const sim = WasmSimulation.create({
      seed: 'watch-envoys',
      personId: 'player-1',
    })
    sim.handle.startOverseer(16, 24)
    sim.syncState()
    const { state } = sim
    sendEnvoys(state)
    const lines = scoreLines(state, true)
    expect(lines).toHaveLength(MAX_WATCH_BOARD)
    const validNames = new Set<string>(Object.values(WORLDS).map((w) => w.name))
    for (const line of lines) {
      expect(line.from).toBeDefined()
      expect(validNames.has(line.from ?? '')).toBe(true)
    }
    sim.dispose()
  })
})
