import { HOME } from '@heygrady/hexagonoids-engine'
import {
  createNetworkPilot,
  GOAL_NAMES,
  WasmSimulation,
} from '@heygrady/hexagonoids-environment'
import { afterEach, describe, expect, it } from 'vite-plus/test'

import { DEFAULT_PLAYER_ID } from '../../src/components/hexagonoids/constants'

import {
  showTitleWorldOnEngine,
  TITLE_OPPONENTS,
} from '../../src/components/hexagonoids/engine/titleWorld'
import { createWasmEngine } from '../../src/components/hexagonoids/engine/wasmEngine'
import { createHudDrawing } from '../../src/components/hexagonoids/frame/drawHud'
import { createMap } from '../../src/components/hexagonoids/frame/map'
import { createView } from '../../src/components/hexagonoids/frame/view'
import { createLists } from '../../src/components/hexagonoids/render/instances'
import {
  clearMenuHeroCache,
  getMenuHero,
  getMenuHeroForPopulation,
} from '../../src/components/hexagonoids/training/menuHeroes'
import menuHeroesData from '../../src/components/hexagonoids/training/menuHeroes.json'
import { COLONY_IDS } from '../../src/components/hexagonoids/worlds/colonies'

afterEach(() => {
  clearMenuHeroCache()
})

describe('menuHeroes', () => {
  it('bundles compact CPPN champions for all three goals', () => {
    const serialized = JSON.stringify(menuHeroesData)
    expect(serialized.length).toBeGreaterThan(0)
    expect(serialized.length).toBeLessThan(64 * 1024)
    for (const goal of GOAL_NAMES) {
      expect(menuHeroesData).toHaveProperty(goal)
    }
  })

  it('hydrates every goal and colony into a working StaticExecutor pilot', () => {
    for (const goal of GOAL_NAMES) {
      const executor = getMenuHero(goal)
      expect(executor).toBeDefined()
      expect(getMenuHero(goal)).toBe(executor)

      const game = WasmSimulation.create({
        seed: `menu-hero-test-${goal}`,
        world: HOME,
        personId: DEFAULT_PLAYER_ID,
      })
      game.startArena(2, 40)
      if (executor === undefined)
        throw new Error(`Missing executor for ${goal}`)
      const pilot = createNetworkPilot(executor, game)
      const keys = pilot.fly(game.state, DEFAULT_PLAYER_ID)
      expect(typeof keys.left).toBe('boolean')
      expect(typeof keys.right).toBe('boolean')
      expect(typeof keys.thrust).toBe('boolean')
      expect(typeof keys.fire).toBe('boolean')
      game.dispose()
    }

    for (const colony of COLONY_IDS) {
      expect(getMenuHeroForPopulation(colony)).toBeDefined()
    }
  })
})

describe('showTitleWorld and title HUD', () => {
  it('spawns a live AI-only arena without an idle human player ship', () => {
    const game = createWasmEngine({ seed: 'title-world-test', world: HOME })
    try {
      showTitleWorldOnEngine(game)
      expect(game.state.mode).toBe('overseer')
      expect(game.state.players.size).toBe(TITLE_OPPONENTS)
      expect(game.state.players.has('player-1')).toBe(false)
      expect(game.state.rocks.size).toBeGreaterThan(0)
      // Opponents warp in over the initial ticks and fly live.
      for (let i = 0; i < 60; i++) game.tick({}, 33)
      expect(game.state.ships.size).toBeGreaterThan(0)
    } finally {
      game.dispose()
    }
  })

  it('suppresses HUD scoreboard rendering on the title screen', () => {
    const game = createWasmEngine({ seed: 'title-hud-test', world: HOME })
    try {
      showTitleWorldOnEngine(game)
      const hud = createHudDrawing()
      hud.notes.isTitle = true
      hud.notes.corner = ['99 generations']
      const view = createView(HOME, 1280, 720)
      const { words } = createLists()
      hud.fill(words, game.state, view, 16, createMap(view))
      expect(words.count).toBe(0)
    } finally {
      game.dispose()
    }
  })
})
