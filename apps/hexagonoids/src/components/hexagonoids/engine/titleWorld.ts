import {
  type EngineInstance,
  fillGlobe,
  type GameState,
} from '@heygrady/hexagonoids-engine'

/** How much rock drifts over the globe behind the title, counted in large ones. */
const TITLE_ROCKS = 64

/**
 * The world without a game, behind the title and the menus. Nobody flies there. The rocks of the last game stay, and as many
 * come in or go as there should be, off screen. A page that has just opened has none, so it gets them at once.
 */
export function showTitleWorld(
  state: GameState,
  rng: EngineInstance['rng']
): void {
  for (const things of [state.players, state.ships, state.bullets]) {
    things.clear()
  }
  state.mode = 'arena'
  state.endedAt = null
  state.rounds = []
  state.nextRoundAt = null
  state.globeRocks = TITLE_ROCKS
  state.rockGrowth = 0
  if (state.rocks.size === 0) fillGlobe(state, rng)
}
