import {
  ARENA_ROUNDS,
  type EngineInstance,
  type GameState,
  MAX_DELTA,
  type PlayerState,
  spawnRock,
} from '@heygrady/hexagonoids-engine'
import { createRNG } from '@neat-evolution/utils'
import { waitFor } from '@testing-library/dom'
import { flush } from 'solid-js'
import { vi } from 'vite-plus/test'

import { DEFAULT_PLAYER_ID } from '../../src/components/hexagonoids/constants'
import type { AppMode } from '../../src/components/hexagonoids/types'
import { createFakeRenderer, type FakeRenderer } from './fakeRenderer'
import { stubLayout } from './layout'

let cleanUp = () => {}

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
 * Every game gets modules of its own, so that nothing is left from the last one.
 */
export async function mountGame(fake: FakeRenderer, initialAppMode?: AppMode) {
  const layout = stubLayout()
  // The shapes of the rocks and the sparks. A crash depends on the shape.
  const shapes = createRNG('shapes')
  vi.spyOn(Math, 'random').mockImplementation(() => shapes.gen())
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.resetModules()
  vi.doMock('../../src/components/hexagonoids/render/renderer', () => ({
    createRenderer: fake.createRenderer,
    NoWebGpuError: fake.NoWebGpuError,
  }))
  const { render } = await import('@solidjs/web')
  const { HexagonoidsCanvas } =
    await import('../../src/components/hexagonoids/HexagonoidsCanvas')
  const container = document.body.appendChild(document.createElement('div'))
  const dispose = render(
    () => <HexagonoidsCanvas initialAppMode={initialAppMode} />,
    container
  )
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
  getEngine: () => EngineInstance | undefined,
  initialAppMode?: AppMode
) {
  const fake = createFakeRenderer()
  const layout = await mountGame(fake, initialAppMode)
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
      engine.mutate((draft) => {
        player().score = score
        player().lives = 0
        draft.rounds = Array.from({ length: ARENA_ROUNDS - 1 }, () => [
          { playerId: DEFAULT_PLAYER_ID, score: 0, made: 0 },
        ])
      })
      // New ships cannot be hit for the first few seconds.
      for (let time = 0; time < 5000; time += MAX_DELTA) {
        engine.mutate((draft) => draft.rocks.clear())
        engine.tick({}, MAX_DELTA)
      }
      engine.mutate((draft) => {
        for (const ship of draft.ships.values()) {
          spawnRock(draft, ship, 2, engine.rng)
        }
      })
      // The ship may sit in a notch of the rock for a moment.
      for (let i = 0; i < 200 && state.endedAt === null; i++) {
        frames()
      }
    },
  }
}
