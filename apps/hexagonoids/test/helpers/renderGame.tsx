import '@babylonjs/core/Culling/ray'
import { EngineStore } from '@babylonjs/core/Engines/engineStore'
import {
  type GameState,
  MAX_DELTA,
  type PlayerState,
  spawnRock,
} from '@heygrady/hexagonoids-engine'
import type { ReactiveEngine } from '@heygrady/hexagonoids-engine/solid'
import { createRNG } from '@neat-evolution/utils'
import { waitFor } from '@testing-library/dom'
import { flush } from 'solid-js'
import { vi } from 'vite-plus/test'

import { DEFAULT_PLAYER_ID } from '../../src/components/hexagonoids/constants'
import type { AppMode } from '../../src/components/hexagonoids/types'

/** jsdom has no layout, so tests say when the canvas is in view. */
let setInView = (_inView: boolean) => {}
class FakeIntersectionObserver {
  constructor(private readonly report: IntersectionObserverCallback) {}
  observe(target: Element) {
    setInView = (isIntersecting) => {
      const entry = { target, isIntersecting } as IntersectionObserverEntry
      this.report([entry], this as unknown as IntersectionObserver)
    }
  }
  unobserve() {}
  disconnect() {}
}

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
 * The whole game on a page without a graphics card. Frames are drawn by hand.
 * The test file must replace Babylon's `Engine` with its `NullEngine`, and pass
 * on the engine that the game makes. Give that engine a seed, so that every run
 * plays the same game.
 *
 * Some meshes and materials live in module variables and belong to the first
 * scene, so every game gets modules of its own.
 */
export async function renderGame(
  getEngine: () => ReactiveEngine | undefined,
  initialAppMode?: AppMode
) {
  vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver)
  vi.spyOn(console, 'log').mockImplementation(() => {})
  // The shapes of the rocks and the sparks. A crash depends on the shape.
  const shapes = createRNG('shapes')
  vi.spyOn(Math, 'random').mockImplementation(() => shapes.gen())
  vi.resetModules()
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
  await waitFor(() => {
    if (EngineStore.LastCreatedScene?.activeCamera == null) {
      throw new Error('The scene is not ready')
    }
  })

  const scene = EngineStore.LastCreatedScene
  const engine = getEngine()
  if (scene == null || engine === undefined) throw new Error('No game')
  const babylon = scene.getEngine()
  babylon.stopRenderLoop()
  flush()
  vi.spyOn(babylon, 'getDeltaTime').mockReturnValue(16)

  const state: GameState = engine.state
  const player = (): PlayerState => {
    const found = state.players.get(DEFAULT_PLAYER_ID)
    if (found === undefined) throw new Error('No player')
    return found
  }

  /** Draw frames, 16 ms apart. */
  const frames = (count = 1) => {
    for (let i = 0; i < count; i++) act(() => scene.render())
  }

  return {
    engine,
    state,
    scene,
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
    scrollOutOfView: () => act(() => setInView(false)),
    scrollIntoView: () => {
      act(() => setInView(true))
      babylon.stopRenderLoop()
    },
    /** Crash the ship into a rock on the player's last life. */
    lastCrash: (score: number) => {
      // Without lives and without a ship, a player would wait for ever.
      if (!player().alive) throw new Error('No ship to crash')
      engine.mutate(() => {
        player().score = score
        player().lives = 0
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
        act(() => scene.render())
      }
    },
  }
}
