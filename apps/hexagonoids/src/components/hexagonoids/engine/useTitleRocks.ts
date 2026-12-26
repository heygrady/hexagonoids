import {
  pointAround,
  returnLostRocks,
  ROCK_LARGE_SIZE,
  ROCK_RANGE,
  spawnRock,
  spawnWave,
  Vector3,
} from '@heygrady/hexagonoids-engine'

import { pointUnderCamera } from '../frame/view'
import { useGameScreen } from '../menu/GameScreenProvider'
import { useEngine } from './EngineProvider'
import { onTick, useFrame } from './FrameProvider'

/** How many rocks drift past behind the title. About half of them are on screen. */
const TITLE_ROCKS = 8
/** How often to look for title rocks that have drifted away, in milliseconds. */
const TITLE_CHECK_PERIOD = 500

/**
 * Behind the title, and behind the result of a game without opponents: rocks that nobody shoots. As in a game, the ones that
 * drift away come back.
 */
export function useTitleRocks(): void {
  const engine = useEngine()
  const { view, hooks } = useFrame()
  const { screen } = useGameScreen()

  let checkedAt = Number.NEGATIVE_INFINITY
  onTick(() => {
    const { state } = engine
    // The world of the arena goes on by itself.
    const isOver = screen().phase === 'over' && state.mode === 'single'
    if (state.players.size > 0 && !isOver) return
    // The clock can also go back: observe mode sets it.
    const waited = state.now - checkedAt
    if (waited >= 0 && waited < TITLE_CHECK_PERIOD) return
    checkedAt = state.now

    // There is no ship, so they gather around the place that the camera looks at.
    const { x, y, z } = pointUnderCamera(view)
    const centre = { x, y, z, angularVelocity: Vector3.Zero() }
    const { isRockOnScreen } = hooks
    engine.mutate((s) => {
      if (s.rocks.size === 0) {
        // The page has just opened, so they may start in view.
        for (let i = 0; i < TITLE_ROCKS; i++) {
          const bearing = engine.rng.gen() * Math.PI * 2
          const distance = engine.rng.gen() * ROCK_RANGE
          const start = pointAround(centre, bearing, distance)
          spawnRock(s, start, ROCK_LARGE_SIZE, engine.rng)
        }
      }
      // A game can leave more behind, above all in the arena.
      for (const rock of s.rocks.values()) {
        if (s.rocks.size <= TITLE_ROCKS) break
        if (!isRockOnScreen(rock)) s.rocks.delete(rock.id)
      }
      const missing = TITLE_ROCKS - s.rocks.size
      if (missing > 0) {
        spawnWave(s, centre, missing, engine.rng, isRockOnScreen)
      }
      returnLostRocks(s, [centre], engine.rng, isRockOnScreen)
    })
  })
}
