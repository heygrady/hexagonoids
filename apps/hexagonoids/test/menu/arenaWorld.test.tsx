import {
  type PlayerState,
  rockSurface,
  worldOf,
} from '@heygrady/hexagonoids-engine'
import { fireEvent, screen } from '@testing-library/dom'
import { afterEach, beforeEach, expect, it, vi } from 'vite-plus/test'

import type { WasmEngineInstance } from '../../src/components/hexagonoids/engine/wasmEngine'

const mocks = vi.hoisted(() => ({
  engine: undefined as WasmEngineInstance | undefined,
}))

vi.mock(
  '../../src/components/hexagonoids/engine/wasmEngine',
  async (importOriginal) => {
    const original =
      await importOriginal<
        typeof import('../../src/components/hexagonoids/engine/wasmEngine')
      >()
    const createWasmEngine = (
      options?: Parameters<typeof original.createWasmEngine>[0]
    ) => {
      mocks.engine = original.createWasmEngine({ ...options, seed: 'worlds' })
      return mocks.engine
    }
    return { ...original, createWasmEngine }
  }
)
vi.mock('@heygrady/solid-tone', () => ({
  play: vi.fn(),
  hold: vi.fn(),
  release: vi.fn(),
  LazyAudio: () => null,
}))
// Nobody learns here: training needs web workers.
vi.mock('../../src/components/hexagonoids/training/startPopulations', () => ({
  startPopulations: () => ({
    evolve: async () => {},
    stop: async () => {},
    close: async () => {},
  }),
}))

import { WON_WORLDS_KEY } from '../../src/components/hexagonoids/campaign/wonWorlds'
import { LEAGUE_KEY } from '../../src/components/hexagonoids/league/league'
import { HIGH_SCORES_KEY } from '../../src/components/hexagonoids/menu/highScores'
import { SETTINGS_KEY } from '../../src/components/hexagonoids/menu/settings'
import { COLONY_IDS } from '../../src/components/hexagonoids/worlds/colonies'
import { WORLD_LIGHTS } from '../../src/components/hexagonoids/worlds/worldLights'
import { act, cleanUpGame, renderGame } from '../helpers/renderGame'

// The first test loads the whole game.
vi.setConfig({ testTimeout: 60_000 })

const read = (key: string) => JSON.parse(localStorage.getItem(key) ?? 'null')
const save = (key: string, value: unknown) =>
  localStorage.setItem(key, JSON.stringify(value))

beforeEach(() => {
  localStorage.clear()
  save(WON_WORLDS_KEY, ['magnus', 'pale', 'cinder'])
})
afterEach(() => {
  cleanUpGame()
  vi.restoreAllMocks()
})

const click = (name: string) =>
  act(() => fireEvent.click(screen.getByRole('button', { name })))
const press = (...keys: string[]) => {
  for (const key of keys) {
    act(() => {
      const target = document.activeElement ?? document.body
      fireEvent.keyDown(target, { key })
      fireEvent.keyUp(target, { key })
    })
  }
}
const world = () => screen.getByRole('spinbutton', { name: 'World' })
const shown = () => world().getAttribute('aria-valuetext')

async function openArena() {
  const game = await renderGame(() => mocks.engine)
  click('Arena')
  return game
}
const isPilot = ({ opponent }: PlayerState) => opponent

it('goes through the worlds that are won, in the order of their orbits, and remembers one', async () => {
  await openArena()
  expect(screen.getByRole('button', { name: 'Play' })).toHaveFocus()
  press('ArrowDown')
  expect(world()).toHaveFocus()
  const seen = [shown()]
  for (let i = 0; i < 4; i++) {
    press('ArrowRight')
    seen.push(shown())
  }
  expect(seen).toEqual(['Home', 'Pale', 'Magnus', 'Cinder', 'Home'])
  press('ArrowLeft', 'ArrowLeft')
  expect(shown()).toBe('Magnus')
  cleanUpGame()

  await openArena()
  expect(shown()).toBe('Magnus')
  cleanUpGame()

  // Without the worlds that were won, there is only Home.
  localStorage.removeItem(WON_WORLDS_KEY)
  await openArena()
  expect(shown()).toBe('Home')
  expect(world()).toHaveAttribute('aria-disabled', 'true')
  press('ArrowDown')
  expect(screen.getByRole('spinbutton', { name: 'Ships' })).toHaveFocus()
})

it('has the chosen world behind the menu, with its light and as much rock as fits on it', async () => {
  const { state, frames, lastCommit } = await openArena()
  const ground = () => {
    frames()
    return lastCommit()?.[0].ground
  }
  /** Large rocks for each effective unit of ground, accounting for small-world rockSurface scaling. */
  const density = () => state.rocks.size / rockSurface(state.world.surface)
  const atHome = density()
  for (const id of ['pale', 'magnus', 'cinder', 'home'] as const) {
    click('Next World')
    expect(ground()).toMatchObject({
      radius: worldOf(id).radius,
      light: WORLD_LIGHTS[id],
    })
    expect(density() / atHome).toBeGreaterThan(0.7)
    expect(density() / atHome).toBeLessThan(1.4)
  }
  // It also changes when the player comes back to this screen from a game somewhere else.
  click('Next World')
  click('Back')
  click('Watch')
  click('Begin')
  press('Escape')
  click('Leave')
  expect(state.world.id).toBe('home')
  click('Arena')
  expect(state.world.id).toBe('pale')
})

it('has the rules of Home on every world, and envoys from all of them', async () => {
  save(SETTINGS_KEY, { arenaWorld: 'pale' })
  const { state, player, frames, safeFrames } = await openArena()
  click('Play')
  frames()
  expect(state.world.id).toBe('pale')
  expect(state.mode).toBe('arena')
  // As many opponents as on Home. One of them lives here.
  const pilots = [...state.players.values()].filter(isPilot)
  expect(pilots.map(({ from }) => from)).toEqual(COLONY_IDS.slice(0, 8))
  safeFrames(10)
  const opponents = screen.getByRole('list', { name: 'Opponents' })
  expect(opponents).toHaveTextContent(/Pale.*Rust.*Haze.*Cinder/)

  // The league goes by the arena on Home.
  const { standings } = read(LEAGUE_KEY)
  safeFrames(1500)
  expect(pilots.some(({ score }) => score > 0)).toBe(true)
  expect(read(LEAGUE_KEY).standings).toEqual(standings)

  const wasmEngine = mocks.engine
  if (wasmEngine === undefined) throw new Error('No engine')
  wasmEngine.setPlayerScore(player().id, 700)
  press('Escape')
  click('End game')
  press('a', 'c', 'e', 'ArrowDown', 'Enter')
  expect(read(HIGH_SCORES_KEY).arena).toMatchObject([
    { initials: 'ACE', score: 700, world: 'pale' },
  ])
  expect(shown()).toBe('Pale')
})

it('lets the player be alone on any world', async () => {
  save(SETTINGS_KEY, { arenaWorld: 'magnus', opponents: 0 })
  const { state, player } = await openArena()
  click('Play')
  expect(state.world.id).toBe('magnus')
  expect(state.players.size).toBe(1)
  const wasmEngine = mocks.engine
  if (wasmEngine === undefined) throw new Error('No engine')
  wasmEngine.setPlayerScore(player().id, 900)
  press('Escape')
  click('End game')
  press('a', 'c', 'e', 'ArrowDown', 'Enter')
  expect(read(HIGH_SCORES_KEY).alone).toMatchObject([
    { score: 900, world: 'magnus' },
  ])
})
