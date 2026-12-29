import type { EngineInstance } from '@heygrady/hexagonoids-engine'
import { fireEvent, screen, waitFor } from '@testing-library/dom'
import { afterEach, beforeEach, expect, it, vi } from 'vite-plus/test'

const mocks = vi.hoisted(() => ({
  engine: undefined as EngineInstance | undefined,
}))

vi.mock(
  '../../src/components/hexagonoids/engine/wasmEngine',
  async (importOriginal) => {
    const original =
      await importOriginal<
        typeof import('../../src/components/hexagonoids/engine/wasmEngine')
      >()
    const { createGame } = await import('@heygrady/hexagonoids-engine')
    const createWasmEngine = (options?: Parameters<typeof createGame>[0]) => {
      mocks.engine = createGame({ ...options, seed: 'canvas' })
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

import { CAMERA_RADIUS } from '../../src/components/hexagonoids/constants'
import { SETTINGS_KEY } from '../../src/components/hexagonoids/menu/settings'
import { createFakeRenderer } from '../helpers/fakeRenderer'
import { act, cleanUpGame, mountGame, renderGame } from '../helpers/renderGame'
import { stubStorage } from '../helpers/storage'

// The first test loads the whole game.
vi.setConfig({ testTimeout: 30_000 })

const start = () => renderGame(() => mocks.engine)
const press = (...keys: string[]) => {
  for (const key of keys) {
    act(() => fireEvent.keyDown(document.activeElement ?? window, { key }))
    act(() => fireEvent.keyUp(document.activeElement ?? window, { key }))
  }
}
const menu = () => screen.queryByRole('heading', { level: 2 })

let logError = vi.spyOn(console, 'error')
beforeEach(() => {
  stubStorage(new Map([[SETTINGS_KEY, '{"opponents":0}']]))
  logError = vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => {
  cleanUpGame()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

it('says that it needs WebGPU, and logs no error', async () => {
  const fake = createFakeRenderer()
  fake.createRenderer.mockRejectedValue(new fake.NoWebGpuError())
  const layout = await mountGame(fake)
  act(() => layout.setInView(true))

  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Hexagonoids needs WebGPU, which this browser does not have.'
  )
  expect(menu()).toBeNull()
  expect(logError).not.toHaveBeenCalled()
})

it('says so and logs the error when anything else goes wrong', async () => {
  const fake = createFakeRenderer()
  const error = new Error('The device is broken')
  fake.createRenderer.mockRejectedValue(error)
  await mountGame(fake)

  expect(await screen.findByRole('alert')).toHaveTextContent(
    'The picture stopped. Load the page again.'
  )
  expect(menu()).toBeNull()
  expect(logError).toHaveBeenCalledExactlyOnceWith(error)
})

it('ends the game when the graphics card is gone for good', async () => {
  const { state, frames, loseGraphics } = await start()
  press(' ', ' ')
  frames(10)
  const { now } = state
  loseGraphics()

  expect(screen.getByRole('alert')).toHaveTextContent('The picture stopped.')
  frames(10)
  expect(state.now).toBe(now)
  press('Escape')
  expect(menu()).toBeNull()
})

it('lets go of a graphics card that comes after the game is gone', async () => {
  const fake = createFakeRenderer()
  const { promise, resolve } = Promise.withResolvers<void>()
  const make = fake.createRenderer.getMockImplementation()
  if (make === undefined) throw new Error('No renderer')
  fake.createRenderer.mockImplementation(async (...args) => {
    await promise
    return make(...args)
  })
  await mountGame(fake)
  expect(fake.createRenderer).toHaveBeenCalledOnce()
  cleanUpGame()
  expect(fake.dispose).not.toHaveBeenCalled()

  resolve()
  await waitFor(() => expect(fake.dispose).toHaveBeenCalledOnce())
  expect(fake.commit).not.toHaveBeenCalled()
  expect(fake.isRunning()).toBe(false)
})

it('waits with one picture until it is in view', async () => {
  const fake = createFakeRenderer()
  const layout = await mountGame(fake)
  act(() => layout.setInView(false))
  await waitFor(() => expect(menu()).not.toBeNull())
  expect(fake.isRunning()).toBe(false)
  expect(fake.commit).toHaveBeenCalledOnce()

  act(() => layout.setInView(true))
  expect(fake.isRunning()).toBe(true)
  act(() => layout.setInView(false))
  expect(fake.isRunning()).toBe(false)
})

it('draws one picture in the new size during a pause', async () => {
  const { state, lists, lastCommit, frames, resize } = await start()
  press(' ', ' ')
  frames(60)
  press('Escape')
  const { now } = state
  const before = lastCommit()

  // A thing far to the side only counts in a wide window.
  const ship = [...state.ships.values()][0]
  if (ship === undefined) throw new Error('No ship')
  resize(400, 800)
  const narrow = lists.cells.count
  expect(lastCommit()).not.toBe(before)
  expect(lastCommit()?.[0]).toEqual(before?.[0])
  resize(3000, 800)
  resize(3000, 800)
  expect(lists.cells.count).toBeGreaterThan(narrow)
  expect(state.now).toBe(now)
})

it('looks from further away with V, and from the normal place again', async () => {
  const { state, frames, lastCommit } = await start()
  const distance = () => lastCommit()?.[0].camera.distance ?? Number.NaN
  // Nobody can press it in a menu.
  press('v')
  frames(60)
  expect(distance()).toBe(CAMERA_RADIUS)

  press(' ', ' ')
  press('v')
  frames(120)
  const further = distance()
  press('V')
  frames(120)
  const globe = distance()
  expect(further).toBeGreaterThan(CAMERA_RADIUS)
  expect(globe).toBeGreaterThan(further)

  // Nothing moves in a pause.
  press('v', 'Escape')
  const { now } = state
  frames(60)
  press('Escape')
  frames()
  expect(state.now).toBeGreaterThan(now)
  expect(distance()).toBeGreaterThan((globe + further) / 2)
  frames(120)
  expect(distance()).toBe(CAMERA_RADIUS)
})

it('leans ahead of a fast ship, and looks straight down on a new one', async () => {
  const { frames, lastCommit } = await start()
  const tilt = () => Math.acos(lastCommit()?.[0].camera.tilt.w ?? Number.NaN)
  press(' ', ' ')
  frames(5)
  expect(tilt()).toBe(0)
  act(() => fireEvent.keyDown(window, { key: 'ArrowUp' }))
  frames(120)
  expect(tilt()).toBeGreaterThan(0.01)

  press('Escape', 'ArrowDown', 'Enter')
  press(' ')
  frames(5)
  expect(tilt()).toBe(0)
})

it('goes on after the page has hidden the canvas', async () => {
  const { lastCommit, frames, resize } = await start()
  press(' ', ' ')
  frames(10)
  press('Escape')
  resize(0, 0)
  resize(1280, 720)
  press('Escape')
  frames(10)
  const { x, y, z, w } = lastCommit()?.[0].camera.rotation ?? {}
  expect(Math.hypot(x ?? NaN, y ?? NaN, z ?? NaN, w ?? NaN)).toBeCloseTo(1)
})
