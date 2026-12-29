import { PLAYER_STARTING_LIVES } from '@heygrady/hexagonoids-engine'
import { fireEvent, screen, within } from '@testing-library/dom'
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
      mocks.engine = original.createWasmEngine({
        ...options,
        seed: 'scoreboard',
      })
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

import { SETTINGS_KEY } from '../../src/components/hexagonoids/menu/settings'
import { act, cleanUpGame, renderGame } from '../helpers/renderGame'
import { stubStorage } from '../helpers/storage'

// The first test loads the whole game.
vi.setConfig({ testTimeout: 30_000 })

beforeEach(() => {
  stubStorage(new Map([[SETTINGS_KEY, '{"opponents":4}']]))
})
afterEach(() => {
  cleanUpGame()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const click = (name: string) =>
  act(() => fireEvent.click(screen.getByRole('button', { name })))

const board = () => screen.queryByRole('list', { name: 'Opponents' })
const lines = () => within(board() ?? document.body).getAllByRole('listitem')
/** Each line in words: where the envoy is from, and its points. */
const points = () => lines().map(({ textContent }) => textContent)
const pointsOf = (...points: number[]) =>
  ['Pale', 'Rust', 'Haze', 'Cinder'].map((from, i) => `${from} ${points[i]}`)

it('shows the points of all opponents, in the same order for the whole game', async () => {
  const { state, lists, safeFrames, frames } = await renderGame(
    () => mocks.engine
  )
  expect(board()).toBeNull()
  click('Arena')
  click('Play')
  frames()
  expect(points()).toEqual(pointsOf(0, 0, 0, 0))

  // They all come in, and then stand still in an empty world.
  safeFrames(330)
  const wasmEngine = mocks.engine
  if (wasmEngine === undefined) throw new Error('No engine')
  wasmEngine.setRockSupply(false)
  wasmEngine.clearRocks()
  wasmEngine.setOpponentLives(PLAYER_STARTING_LIVES + 1)
  const [, first, , third] = state.players.values()
  if (first === undefined || third === undefined) throw new Error('No opponent')
  for (const player of state.players.values()) {
    wasmEngine.setPlayerScore(player.id, 0)
  }
  wasmEngine.setPlayerScore(third.id, 1200)
  wasmEngine.setPlayerLives(third.id, PLAYER_STARTING_LIVES)
  wasmEngine.setPlayerScore(first.id, 50)
  frames()
  expect(points()).toEqual(pointsOf(50, 0, 1200, 0))

  // It is dim while its ship is away, and starts again at 0 after the last one.
  const opacities = () => {
    const { colors, count } = lists.words
    return new Set(Array.from({ length: count }, (_, i) => colors[i * 4 + 3]))
  }
  const before = opacities()
  // All opponents are alive (only full opacity plus the burst reserve bar border/track).
  expect(before.has(0.75)).toBe(false)
  act(() => wasmEngine.killPlayer(third.id))
  frames()
  const after = opacities()
  expect(after.size).toBe(before.size + 1)
  expect(after.has(0.75)).toBe(true)
  expect(points()).toEqual(pointsOf(50, 0, 1200, 0))
  for (let i = 0; i < PLAYER_STARTING_LIVES; i++) {
    wasmEngine.killPlayer(third.id)
  }
  frames()
  expect(points()).toEqual(pointsOf(50, 0, 0, 0))
})

it('changes the page only when a line changes', async () => {
  const { frames } = await renderGame(() => mocks.engine)
  click('Arena')
  click('Play')
  frames(2)
  const changes: MutationRecord[] = []
  const observer = new MutationObserver((records) => changes.push(...records))
  const list = board()
  if (list === null) throw new Error('No scoreboard')
  observer.observe(list, { childList: true, subtree: true, attributes: true })
  frames(20)
  changes.push(...observer.takeRecords())
  expect(changes).toEqual([])
})

it('is not there in the first round of a player who is alone', async () => {
  stubStorage(new Map([[SETTINGS_KEY, '{"opponents":0}']]))
  const { frames, lists } = await renderGame(() => mocks.engine)
  click('Arena')
  click('Play')
  frames(2)
  expect(screen.queryByRole('list')).toBeNull()
  expect(board()).toBeNull()
  // The score and three ships are all that the hud has.
  expect(lists.words.count).toBeLessThan(50)
})
