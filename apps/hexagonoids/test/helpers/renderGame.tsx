import {
  ARENA_ROUNDS,
  type GameState,
  MAX_DELTA,
  type PlayerState,
  ROUND_COUNTDOWN,
} from '@heygrady/hexagonoids-engine'
import { createRNG } from '@neat-evolution/utils'
import { waitFor } from '@testing-library/dom'
import { flush } from 'solid-js'
import { vi } from 'vite-plus/test'

import { DEFAULT_PLAYER_ID } from '../../src/components/hexagonoids/constants'
import type { WasmEngineInstance } from '../../src/components/hexagonoids/engine/wasmEngine'
import { createFakeRenderer, type FakeRenderer } from './fakeRenderer'
import { stubLayout } from './layout'

let cleanUp = () => {}
let activeFake: FakeRenderer | undefined
let loadedGame:
  | {
      render: typeof import('@solidjs/web').render
      HexagonoidsCanvas: typeof import('../../src/components/hexagonoids/HexagonoidsCanvas').HexagonoidsCanvas
      clearLeague: () => void
      setClock: (time: number) => void
    }
  | undefined

/** Take the game off the page. Call it after each test. */
export const cleanUpGame = () => {
  cleanUp()
  cleanUp = () => {}
}

/** Do something to the page, and let Solid show the result. */
export function act<Result>(action: () => Result): Result {
  const result = action()
  flush()
  return result
}

/**
 * Put the whole game on a page without a graphics card. A stand-in takes the place of the renderer.
 *
 * Modules are loaded once per test file to avoid re-importing Solid and the game tree on every test;
 * mutable singletons are reset before each mount.
 */
export async function mountGame(fake: FakeRenderer) {
  const layout = stubLayout()
  // The shapes of the rocks and the sparks. A crash depends on the shape.
  const shapes = createRNG('shapes')
  vi.spyOn(Math, 'random').mockImplementation(() => shapes.gen())
  vi.spyOn(console, 'log').mockImplementation(() => {})
  activeFake = fake
  if (loadedGame === undefined) {
    const NoWebGpuError = fake.NoWebGpuError
    vi.doMock('../../src/components/hexagonoids/render/renderer', () => ({
      createRenderer: (...args: Parameters<FakeRenderer['createRenderer']>) => {
        if (activeFake === undefined) throw new Error('No active fake renderer')
        return activeFake.createRenderer(...args)
      },
      NoWebGpuError,
    }))
    const [{ render }, { HexagonoidsCanvas }, { clearLeague }, { setClock }] =
      await Promise.all([
        import('@solidjs/web'),
        import('../../src/components/hexagonoids/HexagonoidsCanvas'),
        import('../../src/components/hexagonoids/league/league'),
        import('../../src/components/hexagonoids/worlds/solarSystem'),
      ])
    loadedGame = { render, HexagonoidsCanvas, clearLeague, setClock }
  }
  loadedGame.clearLeague()
  loadedGame.setClock(0)
  const container = document.body.appendChild(document.createElement('div'))
  const { render, HexagonoidsCanvas } = loadedGame
  const dispose = render(() => <HexagonoidsCanvas />, container)
  cleanUp = () => {
    dispose()
    container.remove()
  }
  return layout
}

/**
 * The whole game, ready to be played. Frames are drawn by hand. The test file must pass on the engine that the
 * game makes. Give that engine a seed, so that every run plays the same game.
 */
export async function renderGame(
  getEngine: () => WasmEngineInstance | undefined
) {
  const fake = createFakeRenderer()
  const layout = await mountGame(fake)
  act(() => layout.setInView(true))
  await waitFor(() => {
    if (!fake.isRunning()) throw new Error('The game is not ready')
  })
  const engine = getEngine()
  if (engine === undefined) throw new Error('No game')

  const state: GameState = engine.state
  const player = (): PlayerState => {
    const found = state.players.get(DEFAULT_PLAYER_ID)
    if (found === undefined) throw new Error('No player')
    return found
  }

  /** Let time pass for this many frames, 16 ms apart. The game draws none of them while it stands still. */
  const frames = (count = 1) => {
    for (let i = 0; i < count; i++) act(() => fake.next(16))
  }

  return {
    engine,
    state,
    /** What the last picture shows. */
    lists: fake.lists,
    /** Where its camera is, and the colour of its light. */
    lastCommit: () => fake.commit.mock.lastCall,
    /** Give the canvas another size, in CSS pixels. */
    resize: (width: number, height: number) =>
      act(() => layout.resize(width, height)),
    /** The graphics card goes away, and there is no other. */
    loseGraphics: () => act(() => fake.loseGraphics(new Error('Lost'))),
    player,
    frames,
    /**
     * Draw frames in which nothing can hit the player, as if they had just come
     * back. Opponents do not see them either.
     */
    safeFrames: (count: number) => {
      for (let i = 0; i < count; i++) {
        engine.mutate(() => {
          player().regeneratedAt = state.now
        })
        frames()
      }
      engine.mutate(() => {
        player().regeneratedAt = null
      })
    },
    scrollOutOfView: () => act(() => layout.setInView(false)),
    scrollIntoView: () => act(() => layout.setInView(true)),
    /** Crash the ship into a rock on the player's last life of the last round. All points were made in this round. */
    lastCrash: (score: number) => {
      // Without lives and without a ship, a player would wait for ever.
      if (!player().alive) throw new Error('No ship to crash')
      while (state.rounds.length < ARENA_ROUNDS - 1) {
        engine.setPlayerScore(DEFAULT_PLAYER_ID, 0)
        engine.setPlayerLives(DEFAULT_PLAYER_ID, 0)
        engine.killPlayer(DEFAULT_PLAYER_ID)
        engine.startNextRound(DEFAULT_PLAYER_ID, { x: 0, y: 1, z: 0 })
        engine.tick({}, ROUND_COUNTDOWN)
      }
      engine.setPlayerScore(DEFAULT_PLAYER_ID, score)
      engine.setPlayerLives(DEFAULT_PLAYER_ID, 0)
      // New ships cannot be hit for the first few seconds.
      for (let time = 0; time < 5000; time += MAX_DELTA) {
        engine.clearRocks()
        engine.tick({}, MAX_DELTA)
      }
      for (const ship of [...state.ships.values()]) {
        engine.spawnRockAt(ship, 2)
      }
      // The ship may sit in a notch of the rock for a moment.
      for (let i = 0; i < 200 && state.endedAt === null; i++) {
        frames()
      }
    },
  }
}
